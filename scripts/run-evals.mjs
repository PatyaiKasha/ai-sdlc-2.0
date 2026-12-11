import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkLineEndings } from './check-crlf.mjs';
import { checkExactVersions } from './check-exact-versions.mjs';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const CONVENTIONAL_COMMENT_RE =
  /^(?:[-*]\s+)?(?:\*\*)?(blocking|suggestion|nitpick|question)\(([a-z0-9][a-z0-9._/-]*)\)(?:\*\*)?:\s*(.+)$/;

const ALLOWED_ROLES = new Set(['reviewer', 'test-writer']);
const ALLOWED_KINDS = new Set(['defect', 'green-path', 'test-generation']);

export function parseConventionalComments(text) {
  if (typeof text !== 'string') {
    throw new TypeError('Reviewer output must be a string');
  }
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  const findings = [];
  const unparsedLines = [];

  for (const line of lines) {
    const match = CONVENTIONAL_COMMENT_RE.exec(line);
    if (!match) {
      unparsedLines.push(line);
      continue;
    }
    findings.push({
      label: match[1],
      scope: match[2],
      message: match[3].trim(),
      raw: line,
    });
  }

  return {
    isEmpty: lines.length === 0,
    findings,
    unparsedLines,
  };
}

function validateCaseDefinition(caseDef, folderName, caseDir) {
  const required = ['id', 'title', 'role', 'kind', 'intentFile', 'referenceOutput', 'expected'];
  for (const field of required) {
    if (caseDef[field] === undefined || caseDef[field] === null || caseDef[field] === '') {
      throw new Error(`evals/cases/${folderName}/case.json: missing required field "${field}"`);
    }
  }
  if (caseDef.id !== folderName) {
    throw new Error(
      `evals/cases/${folderName}/case.json: "id" ("${caseDef.id}") must match directory name "${folderName}"`
    );
  }
  if (!ALLOWED_ROLES.has(caseDef.role)) {
    throw new Error(`evals/cases/${folderName}/case.json: unsupported role "${caseDef.role}"`);
  }
  if (!ALLOWED_KINDS.has(caseDef.kind)) {
    throw new Error(`evals/cases/${folderName}/case.json: unsupported kind "${caseDef.kind}"`);
  }

  const requiredFiles = [caseDef.intentFile, caseDef.referenceOutput];
  if (caseDef.role === 'reviewer') {
    if (!caseDef.diffFile) {
      throw new Error(`evals/cases/${folderName}/case.json: reviewer case requires "diffFile"`);
    }
    requiredFiles.push(caseDef.diffFile);
  }
  if (caseDef.role === 'test-writer') {
    if (!caseDef.subjectFile) {
      throw new Error(`evals/cases/${folderName}/case.json: test-writer case requires "subjectFile"`);
    }
    if (!Array.isArray(caseDef.mutations) || caseDef.mutations.length === 0) {
      throw new Error(`evals/cases/${folderName}/case.json: test-writer case requires non-empty "mutations"`);
    }
    requiredFiles.push(caseDef.subjectFile);
    for (const mutant of caseDef.mutations) {
      if (!mutant?.file || !mutant?.description) {
        throw new Error(`evals/cases/${folderName}/case.json: each mutation requires "file" and "description"`);
      }
      requiredFiles.push(mutant.file);
    }
  }

  for (const relFile of requiredFiles) {
    const full = path.join(caseDir, relFile);
    if (!fs.existsSync(full)) {
      throw new Error(`evals/cases/${folderName}: missing referenced file "${relFile}"`);
    }
  }
}

export function loadEvalCases({ rootDir = DEFAULT_ROOT } = {}) {
  const casesDir = path.join(rootDir, 'evals', 'cases');
  if (!fs.existsSync(casesDir)) {
    throw new Error(`Eval cases directory not found: ${casesDir}`);
  }

  const entries = fs
    .readdirSync(casesDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  if (entries.length === 0) {
    throw new Error(`No eval cases found under ${casesDir}`);
  }

  return entries.map((folderName) => {
    const caseDir = path.join(casesDir, folderName);
    const manifestPath = path.join(caseDir, 'case.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Missing case manifest: evals/cases/${folderName}/case.json`);
    }
    let caseDef;
    try {
      caseDef = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    } catch (err) {
      throw new Error(`Invalid JSON in evals/cases/${folderName}/case.json: ${err.message}`);
    }
    validateCaseDefinition(caseDef, folderName, caseDir);
    return { caseDef, caseDir };
  });
}

function resolveCandidateOutputPath({ caseDef, caseDir, runsDir }) {
  if (!runsDir) {
    return path.join(caseDir, caseDef.referenceOutput);
  }
  const ext = caseDef.role === 'test-writer' ? '.test.mjs' : '.md';
  const candidates = [
    path.join(runsDir, `${caseDef.id}${ext}`),
    path.join(runsDir, caseDef.id, caseDef.referenceOutput),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error(
    `No candidate output found for case "${caseDef.id}" in "${runsDir}" (expected ${caseDef.id}${ext} or ${caseDef.id}/${caseDef.referenceOutput})`
  );
}

function verifyFixtureChecks({ caseDef, caseDir, config }) {
  const errors = [];
  const checks = caseDef.fixtureChecks;
  if (!checks) return errors;

  const fixtureDir = path.join(caseDir, checks.fixtureDir);
  if (!fs.existsSync(fixtureDir)) {
    errors.push(`Fixture directory missing: ${checks.fixtureDir}`);
    return errors;
  }

  if (typeof checks.expectExactVersionErrors === 'number') {
    const strictConfig = {
      ...config,
      guardrails: { ...config.guardrails, exactNpmVersions: true, exactVersionIgnorePaths: [] },
    };
    const res = checkExactVersions({ rootDir: fixtureDir, config: strictConfig });
    if (res.errors.length < checks.expectExactVersionErrors) {
      errors.push(
        `Fixture self-check failed: expected at least ${checks.expectExactVersionErrors} exact-version error(s) in ${checks.fixtureDir}, got ${res.errors.length}`
      );
    }
  }

  if (typeof checks.expectLineEndingErrors === 'number') {
    const strictConfig = {
      ...config,
      guardrails: { ...config.guardrails, lineEndings: 'crlf', crlfExemptPaths: [] },
    };
    const res = checkLineEndings({
      rootDir: fixtureDir,
      config: strictConfig,
      files: checks.lfFiles,
    });
    if (res.errors.length < checks.expectLineEndingErrors) {
      errors.push(
        `Fixture self-check failed: expected at least ${checks.expectLineEndingErrors} CRLF line-ending error(s) in ${checks.fixtureDir}, got ${res.errors.length}`
      );
    }
  }

  return errors;
}

export function evaluateReviewerCase({ caseDef, caseDir, outputText, config, mode = 'local' }) {
  const errors = [];
  const expected = caseDef.expected;

  errors.push(...verifyFixtureChecks({ caseDef, caseDir, config }));

  for (const pattern of expected.forbiddenPatterns || []) {
    const re = new RegExp(pattern, 'i');
    if (re.test(outputText)) {
      errors.push(`Output contains forbidden noise matching /${pattern}/i`);
    }
  }

  if (caseDef.kind === 'green-path') {
    const trimmed = outputText.trim();
    const isSilent = trimmed.length === 0;
    const isAllowedLocalLine =
      mode !== 'cloud' &&
      expected.allowLocalGreenPathLine === true &&
      trimmed === expected.localGreenPathLine;

    if (!isSilent && !isAllowedLocalLine) {
      const parsed = parseConventionalComments(outputText);
      const falsePositiveCount = Math.max(parsed.findings.length, parsed.unparsedLines.length, 1);
      errors.push(
        `Green path violation: expected 0 comments${
          mode !== 'cloud' && expected.allowLocalGreenPathLine
            ? ` (or exact local green-path line "${expected.localGreenPathLine}")`
            : ' (silent cloud green path)'
        }, got ${falsePositiveCount} false-positive/unexpected item(s)`
      );
      return {
        id: caseDef.id,
        role: caseDef.role,
        kind: caseDef.kind,
        passed: false,
        findingsCount: falsePositiveCount,
        falsePositives: falsePositiveCount,
        errors,
      };
    }

    return {
      id: caseDef.id,
      role: caseDef.role,
      kind: caseDef.kind,
      passed: errors.length === 0,
      findingsCount: 0,
      falsePositives: 0,
      errors,
    };
  }

  // Defect case
  const parsed = parseConventionalComments(outputText);
  if (parsed.unparsedLines.length > 0) {
    errors.push(
      `Invalid Conventional Comments format on ${parsed.unparsedLines.length} line(s); expected "<label>(<scope>): <message>" (first invalid: "${parsed.unparsedLines[0].slice(0, 80)}")`
    );
  }

  if (parsed.findings.length < (expected.minFindings ?? 1)) {
    errors.push(
      `Expected at least ${expected.minFindings ?? 1} Conventional Comment finding(s), got ${parsed.findings.length}`
    );
  }

  const allowedLabels = new Set(expected.allowedLabels || ['blocking', 'suggestion', 'nitpick', 'question']);
  for (const finding of parsed.findings) {
    if (!allowedLabels.has(finding.label)) {
      errors.push(`Finding uses disallowed label "${finding.label}"`);
    }
  }

  const presentLabels = new Set(parsed.findings.map((f) => f.label));
  for (const reqLabel of expected.requiredLabels || []) {
    if (!presentLabels.has(reqLabel)) {
      errors.push(`Missing required severity label "${reqLabel}"`);
    }
  }

  const hasSubstantive = presentLabels.has('blocking') || presentLabels.has('suggestion');
  if (presentLabels.has('nitpick') && !hasSubstantive) {
    errors.push('Conventional Comments rule violation: "nitpick" must not appear without "blocking" or "suggestion"');
  }

  const substantiveText = parsed.findings
    .filter((f) => f.label === 'blocking' || f.label === 'suggestion')
    .map((f) => f.raw)
    .join('\n');

  for (const evidence of expected.requiredEvidence || []) {
    const matched = evidence.anyOf.some((pat) => new RegExp(pat, 'i').test(substantiveText));
    if (!matched) {
      errors.push(
        `Missing required defect evidence "${evidence.name}" in blocking/suggestion findings`
      );
    }
  }

  const allFindingsText = parsed.findings.map((f) => f.raw).join('\n');
  for (const requiredFile of expected.requiredFiles || []) {
    if (!allFindingsText.includes(requiredFile)) {
      errors.push(`Findings must reference target file "${requiredFile}"`);
    }
  }

  return {
    id: caseDef.id,
    role: caseDef.role,
    kind: caseDef.kind,
    passed: errors.length === 0,
    findingsCount: parsed.findings.length,
    falsePositives: 0,
    errors,
  };
}

function runNodeTestAgainstSubject({ testContent, subjectFilePath, subjectFileName }) {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-sdlc-eval-test-'));
  try {
    const tempSubjectPath = path.join(tempDir, subjectFileName);
    const tempTestPath = path.join(tempDir, 'candidate.test.mjs');
    fs.copyFileSync(subjectFilePath, tempSubjectPath);
    fs.writeFileSync(tempTestPath, testContent, 'utf8');

    const childEnv = {
      ...process.env,
      EVAL_SUBJECT_PATH: tempSubjectPath,
    };
    delete childEnv.NODE_TEST_CONTEXT;

    const res = spawnSync(
      process.execPath,
      ['--test', '--test-reporter=tap', tempTestPath],
      {
        cwd: tempDir,
        encoding: 'utf8',
        env: childEnv,
      }
    );

    const output = `${res.stdout || ''}\n${res.stderr || ''}`;
    const passMatch = /^#\s+pass\s+(\d+)/m.exec(output);
    const failMatch = /^#\s+fail\s+(\d+)/m.exec(output);
    const skipMatch = /^#\s+skipped\s+(\d+)/m.exec(output);
    const testsMatch = /^#\s+tests\s+(\d+)/m.exec(output);

    return {
      status: res.status ?? 1,
      tests: testsMatch ? Number(testsMatch[1]) : 0,
      passed: passMatch ? Number(passMatch[1]) : 0,
      failed: failMatch ? Number(failMatch[1]) : 0,
      skipped: skipMatch ? Number(skipMatch[1]) : 0,
      output: output.trim(),
    };
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}

export function evaluateTestWriterCase({ caseDef, caseDir, testFilePath }) {
  const errors = [];
  const expected = caseDef.expected;

  if (!fs.existsSync(testFilePath)) {
    return {
      id: caseDef.id,
      role: caseDef.role,
      kind: caseDef.kind,
      passed: false,
      testsPassed: 0,
      mutantsKilled: 0,
      mutantsTotal: caseDef.mutations.length,
      falsePositives: 0,
      errors: [`Candidate test file does not exist: ${testFilePath}`],
    };
  }

  const testContent = fs.readFileSync(testFilePath, 'utf8');
  if (testContent.trim().length === 0) {
    errors.push('Candidate test file is empty');
  }

  try {
    execFileSync(process.execPath, ['--check', testFilePath], { stdio: 'pipe' });
  } catch (err) {
    errors.push(`Test file has JS syntax errors: ${err.stderr?.toString('utf8').trim() || err.message}`);
  }

  for (const pattern of expected.forbiddenPatterns || []) {
    const re = new RegExp(pattern);
    if (re.test(testContent)) {
      errors.push(`Test file contains forbidden skipped/focused pattern /${pattern}/`);
    }
  }

  for (const ref of expected.requiredCriteriaRefs || []) {
    if (!testContent.includes(ref)) {
      errors.push(`Test file is missing traceability reference to acceptance criterion "${ref}"`);
    }
  }

  if (!/\bassert(?:\.|[\s(])/.test(testContent)) {
    errors.push('Test file does not contain any assert statements');
  }

  if (errors.length > 0) {
    return {
      id: caseDef.id,
      role: caseDef.role,
      kind: caseDef.kind,
      passed: false,
      testsPassed: 0,
      mutantsKilled: 0,
      mutantsTotal: caseDef.mutations.length,
      falsePositives: 0,
      errors,
    };
  }

  const subjectFileName = path.basename(caseDef.subjectFile);
  const subjectPath = path.join(caseDir, caseDef.subjectFile);

  const baselineRun = runNodeTestAgainstSubject({
    testContent,
    subjectFilePath: subjectPath,
    subjectFileName,
  });

  if (baselineRun.status !== 0 || baselineRun.failed > 0) {
    errors.push(
      `Generated tests failed against valid subject (${caseDef.subjectFile}): exit=${baselineRun.status}, pass=${baselineRun.passed}, fail=${baselineRun.failed}`
    );
  }
  if (baselineRun.skipped > 0) {
    errors.push(`Generated tests skipped ${baselineRun.skipped} test(s)`);
  }
  if (baselineRun.passed < (expected.minTests ?? 1)) {
    errors.push(
      `Expected at least ${expected.minTests ?? 1} passing test(s), got ${baselineRun.passed}`
    );
  }

  let mutantsKilled = 0;
  for (const mutant of caseDef.mutations) {
    const mutantPath = path.join(caseDir, mutant.file);
    const mutantRun = runNodeTestAgainstSubject({
      testContent,
      subjectFilePath: mutantPath,
      subjectFileName,
    });
    if (mutantRun.status === 0) {
      errors.push(
        `Anti-tautology failure: mutant survived (${mutant.file}) — ${mutant.description}`
      );
    } else {
      mutantsKilled += 1;
    }
  }

  return {
    id: caseDef.id,
    role: caseDef.role,
    kind: caseDef.kind,
    passed: errors.length === 0,
    testsPassed: baselineRun.passed,
    mutantsKilled,
    mutantsTotal: caseDef.mutations.length,
    falsePositives: 0,
    errors,
  };
}

export function runEvals({
  rootDir = DEFAULT_ROOT,
  runsDir = null,
  caseFilter = null,
  mode = 'local',
} = {}) {
  if (!['local', 'cloud'].includes(mode)) {
    throw new Error(`Invalid --mode "${mode}": expected "local" or "cloud"`);
  }

  const config = loadConfig({ rootDir });
  let cases = loadEvalCases({ rootDir });

  if (caseFilter) {
    cases = cases.filter(({ caseDef }) => caseDef.id === caseFilter);
    if (cases.length === 0) {
      throw new Error(`No eval case matched --case "${caseFilter}"`);
    }
  }

  const results = [];
  for (const { caseDef, caseDir } of cases) {
    const candidatePath = resolveCandidateOutputPath({ caseDef, caseDir, runsDir });

    if (caseDef.role === 'reviewer') {
      const outputText = fs.readFileSync(candidatePath, 'utf8');
      results.push(evaluateReviewerCase({ caseDef, caseDir, outputText, config, mode }));
    } else if (caseDef.role === 'test-writer') {
      results.push(evaluateTestWriterCase({ caseDef, caseDir, testFilePath: candidatePath }));
    } else {
      throw new Error(`Unhandled role "${caseDef.role}" in case "${caseDef.id}"`);
    }
  }

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  const greenPathFalsePositives = results
    .filter((r) => r.kind === 'green-path')
    .reduce((sum, r) => sum + (r.falsePositives || 0), 0);

  return {
    total: results.length,
    passed,
    failed,
    greenPathFalsePositives,
    mode,
    runsDir: runsDir || 'reference',
    results,
  };
}

function parseCliArgs(argv) {
  const options = { runsDir: null, caseFilter: null, mode: 'local', json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--') continue;
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--runs-dir') {
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) throw new Error('--runs-dir requires a directory path');
      options.runsDir = path.resolve(val);
      i += 1;
    } else if (arg === '--case') {
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) throw new Error('--case requires a case ID');
      options.caseFilter = val;
      i += 1;
    } else if (arg === '--mode') {
      const val = argv[i + 1];
      if (!val || val.startsWith('--')) throw new Error('--mode requires "local" or "cloud"');
      options.mode = val;
      i += 1;
    } else {
      throw new Error(`Unknown CLI argument: "${arg}" (use --help for usage)`);
    }
  }
  return options;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    if (options.help) {
      console.log(
        [
          'Usage: node scripts/run-evals.mjs [options]',
          '',
          'Options:',
          '  --runs-dir <dir>    Validate external agent outputs instead of built-in reference outputs',
          '  --case <id>         Run a single eval case by ID (e.g. 04-reviewer-green-path)',
          '  --mode <local|cloud> Green-path strictness ("cloud" requires 0 bytes; default "local")',
          '  --json              Emit machine-readable JSON report',
          '  -h, --help          Show this help message',
        ].join('\n')
      );
      process.exit(0);
    }

    const summary = runEvals({
      rootDir: DEFAULT_ROOT,
      runsDir: options.runsDir,
      caseFilter: options.caseFilter,
      mode: options.mode,
    });

    if (options.json) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      for (const r of summary.results) {
        const tag = r.passed ? '[PASS]' : '[FAIL]';
        const detail =
          r.role === 'test-writer'
            ? `tests=${r.testsPassed}, mutantsKilled=${r.mutantsKilled}/${r.mutantsTotal}`
            : r.kind === 'green-path'
              ? `falsePositives=${r.falsePositives}`
              : `findings=${r.findingsCount}`;
        console.log(`${tag} ${r.id} (${r.role}/${r.kind}) — ${detail}`);
        for (const err of r.errors) {
          console.error(`       - ${err}`);
        }
      }
      console.log(
        `\nSummary: ${summary.passed}/${summary.total} cases passed, green-path false positives: ${summary.greenPathFalsePositives} (source: ${summary.runsDir}, mode: ${summary.mode})`
      );
    }

    process.exit(summary.failed === 0 ? 0 : 1);
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
