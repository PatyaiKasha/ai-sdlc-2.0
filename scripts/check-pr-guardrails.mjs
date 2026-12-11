import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';
import { validateCommitSubject } from './git-hook-commit-msg.mjs';
import { validateBranchForPush } from './git-hook-pre-push.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export function evaluatePrGuardrails({
  branchName,
  commitSubjects,
  deletedFiles,
  prLabels,
  config,
}) {
  const errors = [];

  const branchCheck = validateBranchForPush(branchName, config);
  if (!branchCheck.valid) {
    errors.push(`Branch check: ${branchCheck.reason}`);
  }

  if (commitSubjects.length === 0) {
    errors.push('Commit check: PR contains no commits to validate');
  } else {
    for (const subject of commitSubjects) {
      const commitCheck = validateCommitSubject(subject, config);
      if (!commitCheck.valid) {
        errors.push(`Commit check: ${commitCheck.reason}`);
      }
    }
  }

  if (config.guardrails.forbidFileDeletionWithoutLabel && deletedFiles.length > 0) {
    const requiredLabel = config.github.labels.allowFileDeletion;
    if (!prLabels.includes(requiredLabel)) {
      errors.push(
        `File deletion check: PR deletes ${deletedFiles.length} file(s) without required label "${requiredLabel}": ${deletedFiles.join(', ')}`
      );
    }
  }

  return { valid: errors.length === 0, errors };
}

function getArg(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const config = loadConfig({ rootDir: DEFAULT_ROOT });
    const branchName = getArg('--branch') || process.env.PR_HEAD_REF || '';
    const baseSha = getArg('--base-sha') || process.env.PR_BASE_SHA || '';
    const headSha = getArg('--head-sha') || process.env.PR_HEAD_SHA || 'HEAD';
    const rawLabels = getArg('--labels') ?? process.env.PR_LABELS ?? '';

    if (!branchName) {
      throw new Error('Missing --branch or PR_HEAD_REF');
    }
    if (!baseSha) {
      throw new Error('Missing --base-sha or PR_BASE_SHA');
    }

    const prLabels = rawLabels
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const logOutput = execFileSync(
      'git',
      ['log', '--format=%s', `${baseSha}..${headSha}`],
      { cwd: DEFAULT_ROOT, encoding: 'utf8' }
    );
    const commitSubjects = logOutput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const diffOutput = execFileSync(
      'git',
      ['diff', '--diff-filter=D', '--name-only', `${baseSha}...${headSha}`],
      { cwd: DEFAULT_ROOT, encoding: 'utf8' }
    );
    const deletedFiles = diffOutput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const result = evaluatePrGuardrails({
      branchName,
      commitSubjects,
      deletedFiles,
      prLabels,
      config,
    });

    if (!result.valid) {
      console.error(`[FAIL] PR guardrails failed (${result.errors.length} error(s)):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }

    console.log(
      `[ok] PR guardrails passed (branch: ${branchName}, commits: ${commitSubjects.length}, deleted files: ${deletedFiles.length})`
    );
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
