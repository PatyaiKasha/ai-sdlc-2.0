import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export function matchesBranchPattern(branchName, pattern) {
  if (pattern.includes('*')) {
    const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
    return new RegExp(`^${escaped}$`).test(branchName);
  }
  return branchName === pattern;
}

export function isProtectedBranch(branchName, protectedBranches) {
  return protectedBranches.some((pattern) => matchesBranchPattern(branchName, pattern));
}

export function validateBranchForPush(branchName, config) {
  if (!branchName || branchName === 'HEAD') {
    return { valid: false, reason: 'Detached HEAD cannot be pushed; checkout a task branch matching git.branchPattern' };
  }

  if (isProtectedBranch(branchName, config.git.protectedBranches)) {
    return {
      valid: false,
      reason: `Direct push to protected branch "${branchName}" is forbidden (protected: ${config.git.protectedBranches.join(', ')})`,
    };
  }

  const branchRegex = new RegExp(config.git.branchPattern);
  if (!branchRegex.test(branchName)) {
    return {
      valid: false,
      reason: `Branch "${branchName}" does not match pattern /${config.git.branchPattern}/ (expected e.g. "${config.git.branchExample}")`,
    };
  }

  return { valid: true };
}

function getCurrentBranch(rootDir) {
  try {
    return execFileSync('git', ['symbolic-ref', '--short', 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], {
      cwd: rootDir,
      encoding: 'utf8',
    }).trim();
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const config = loadConfig({ rootDir: DEFAULT_ROOT });
    const branchName = getCurrentBranch(DEFAULT_ROOT);

    const check = validateBranchForPush(branchName, config);
    if (!check.valid) {
      console.error(`[FAIL] pre-push hook blocked push:\n  ${check.reason}`);
      process.exit(1);
    }

    console.log(`[ok] Branch "${branchName}" passed naming & protection check; running verification...`);
    execFileSync(process.execPath, ['scripts/verify.mjs'], {
      cwd: DEFAULT_ROOT,
      stdio: 'inherit',
    });
  } catch (err) {
    console.error(`[FAIL] pre-push hook failed: ${err.message}`);
    process.exit(err.status || 1);
  }
}
