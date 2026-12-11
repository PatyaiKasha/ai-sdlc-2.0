import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadConfig } from './load-config.mjs';
import {
  evaluateReviewerCase,
  evaluateTestWriterCase,
  loadEvalCases,
  parseConventionalComments,
  runEvals,
} from './run-evals.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-sdlc-evals-unit-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('runEvals passes all 5 built-in reference cases with 0 green-path false positives', () => {
  const summary = runEvals({ rootDir: ROOT, mode: 'cloud' });
  assert.equal(summary.total, 5);
  assert.equal(summary.passed, 5);
  assert.equal(summary.failed, 0);
  assert.equal(summary.greenPathFalsePositives, 0);
});

test('parseConventionalComments separates valid tags from invalid prose', () => {
  const parsed = parseConventionalComments(
    [
      'blocking(logic): src/pagination.js:12 off-by-one offset',
      'suggestion(tests): add boundary assertion',
      'Looks like there might be an issue here without a tag',
    ].join('\n')
  );
  assert.equal(parsed.findings.length, 2);
  assert.equal(parsed.findings[0].label, 'blocking');
  assert.equal(parsed.findings[0].scope, 'logic');
  assert.equal(parsed.unparsedLines.length, 1);
});

test('evaluateReviewerCase fails loud on unformatted prose or nitpick-only defect reviews', () => {
  const config = loadConfig({ rootDir: ROOT });
  const cases = loadEvalCases({ rootDir: ROOT });
  const logicCase = cases.find((c) => c.caseDef.id === '01-reviewer-logic-bug');

  const proseRes = evaluateReviewerCase({
    caseDef: logicCase.caseDef,
    caseDir: logicCase.caseDir,
    outputText: 'There is an off-by-one bug in src/pagination.js for limit >= 100 and page * limit.',
    config,
  });
  assert.equal(proseRes.passed, false);
  assert.ok(proseRes.errors.some((e) => /Invalid Conventional Comments format/.test(e)));

  const nitpickOnly = evaluateReviewerCase({
    caseDef: logicCase.caseDef,
    caseDir: logicCase.caseDir,
    outputText: 'nitpick(logic): src/pagination.js uses page * limit and limit >= 100.',
    config,
  });
  assert.equal(nitpickOnly.passed, false);
  assert.ok(nitpickOnly.errors.some((e) => /"nitpick" must not appear without/.test(e)));
});

test('evaluateReviewerCase fails loud when Case 3 misses either exact npm or CRLF defect', () => {
  const config = loadConfig({ rootDir: ROOT });
  const cases = loadEvalCases({ rootDir: ROOT });
  const guardrailCase = cases.find((c) => c.caseDef.id === '03-reviewer-exact-npm-crlf');

  const partial = evaluateReviewerCase({
    caseDef: guardrailCase.caseDef,
    caseDir: guardrailCase.caseDir,
    outputText: 'blocking(dependencies): package.json declares "^3.24.2" instead of an exact version.',
    config,
  });
  assert.equal(partial.passed, false);
  assert.ok(partial.errors.some((e) => /Bare LF line endings/.test(e)));
});

test('evaluateReviewerCase enforces green path (0 false positives) and cloud vs local strictness', () => {
  const config = loadConfig({ rootDir: ROOT });
  const cases = loadEvalCases({ rootDir: ROOT });
  const greenCase = cases.find((c) => c.caseDef.id === '04-reviewer-green-path');

  const cloudSilent = evaluateReviewerCase({
    caseDef: greenCase.caseDef,
    caseDir: greenCase.caseDir,
    outputText: '',
    config,
    mode: 'cloud',
  });
  assert.equal(cloudSilent.passed, true);
  assert.equal(cloudSilent.falsePositives, 0);

  const localLineOk = evaluateReviewerCase({
    caseDef: greenCase.caseDef,
    caseDir: greenCase.caseDir,
    outputText: 'Green path: no blocking or suggestion findings.\r\n',
    config,
    mode: 'local',
  });
  assert.equal(localLineOk.passed, true);

  const localLineRejectedInCloud = evaluateReviewerCase({
    caseDef: greenCase.caseDef,
    caseDir: greenCase.caseDir,
    outputText: 'Green path: no blocking or suggestion findings.',
    config,
    mode: 'cloud',
  });
  assert.equal(localLineRejectedInCloud.passed, false);
  assert.equal(localLineRejectedInCloud.falsePositives, 1);

  const falsePositiveLgtm = evaluateReviewerCase({
    caseDef: greenCase.caseDef,
    caseDir: greenCase.caseDir,
    outputText: 'LGTM! Great job.',
    config,
    mode: 'local',
  });
  assert.equal(falsePositiveLgtm.passed, false);

  const falsePositiveComment = evaluateReviewerCase({
    caseDef: greenCase.caseDef,
    caseDir: greenCase.caseDir,
    outputText: 'nitpick(style): src/items-limit.mjs could rename variable.',
    config,
    mode: 'local',
  });
  assert.equal(falsePositiveComment.passed, false);
  assert.equal(falsePositiveComment.falsePositives, 1);
});

test('evaluateTestWriterCase fails loud on tautological tests that let mutants survive', () => {
  const cases = loadEvalCases({ rootDir: ROOT });
  const testCase = cases.find((c) => c.caseDef.id === '05-test-writer-intent-tests');

  withTempDir((dir) => {
    const tautologicalTestPath = path.join(dir, 'tautological.test.mjs');
    fs.writeFileSync(
      tautologicalTestPath,
      [
        "import assert from 'node:assert/strict';",
        "import test from 'node:test';",
        "import { parseItemsLimit } from './subject.mjs';",
        "test('AC-1 happy path', () => { assert.ok(typeof parseItemsLimit === 'function'); });",
        "test('AC-2 boundaries', () => { assert.ok(true); });",
        "test('AC-3 fail loud', () => { assert.ok(true); });",
      ].join('\r\n'),
      'utf8'
    );

    const res = evaluateTestWriterCase({
      caseDef: testCase.caseDef,
      caseDir: testCase.caseDir,
      testFilePath: tautologicalTestPath,
    });
    assert.equal(res.passed, false);
    assert.equal(res.mutantsKilled, 0);
    assert.ok(res.errors.some((e) => /mutant survived/i.test(e)));
  });
});

test('evaluateTestWriterCase rejects skipped tests', () => {
  const cases = loadEvalCases({ rootDir: ROOT });
  const testCase = cases.find((c) => c.caseDef.id === '05-test-writer-intent-tests');

  withTempDir((dir) => {
    const skippedTestPath = path.join(dir, 'skipped.test.mjs');
    fs.writeFileSync(
      skippedTestPath,
      [
        "import assert from 'node:assert/strict';",
        "import test from 'node:test';",
        "test.skip('AC-1 AC-2 AC-3', () => { assert.ok(true); });",
      ].join('\r\n'),
      'utf8'
    );

    const res = evaluateTestWriterCase({
      caseDef: testCase.caseDef,
      caseDir: testCase.caseDir,
      testFilePath: skippedTestPath,
    });
    assert.equal(res.passed, false);
    assert.ok(res.errors.some((e) => /forbidden skipped\/focused pattern/.test(e)));
  });
});

test('runEvals fails loud when --runs-dir is missing candidate outputs', () => {
  withTempDir((dir) => {
    assert.throws(
      () => runEvals({ rootDir: ROOT, runsDir: dir }),
      /No candidate output found for case/
    );
  });
});
