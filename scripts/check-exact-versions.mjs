import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const IGNORED_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage']);
const DEP_SECTIONS = ['dependencies', 'devDependencies', 'optionalDependencies'];

const EXACT_SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const ALLOWED_NON_SEMVER_RE = /^(?:workspace:\*|workspace:\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?|file:.+|npm:.+@\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)$/;

export function isExactVersionSpecifier(specifier) {
  if (typeof specifier !== 'string') return false;
  const trimmed = specifier.trim();
  if (!trimmed) return false;
  if (/^[\^~><*=]/.test(trimmed) || /\s/.test(trimmed) || trimmed.includes('||')) {
    return false;
  }
  if (['latest', 'next', 'canary', 'beta', 'alpha', 'rc', '*'].includes(trimmed.toLowerCase())) {
    return false;
  }
  return EXACT_SEMVER_RE.test(trimmed) || ALLOWED_NON_SEMVER_RE.test(trimmed);
}

function toPosixRelative(rootDir, fullPath) {
  return path.relative(rootDir, fullPath).split(path.sep).join('/');
}

function isIgnoredRelativePath(relPath, ignorePrefixes) {
  return ignorePrefixes.some((prefix) => {
    const normalized = prefix.replace(/\\/g, '/').replace(/\/+$/, '');
    return relPath === normalized || relPath.startsWith(`${normalized}/`);
  });
}

function findPackageJsonFiles(dir, rootDir, ignorePrefixes, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    const relPath = toPosixRelative(rootDir, fullPath);
    if (isIgnoredRelativePath(relPath, ignorePrefixes)) continue;

    if (entry.isDirectory()) {
      findPackageJsonFiles(fullPath, rootDir, ignorePrefixes, results);
    } else if (entry.isFile() && entry.name === 'package.json') {
      results.push({ fullPath, relPath });
    }
  }
  return results;
}

export function checkExactVersions({ rootDir = DEFAULT_ROOT, config = loadConfig({ rootDir }) } = {}) {
  if (!config.guardrails.exactNpmVersions) {
    return { skipped: true, errors: [], checkedFiles: 0 };
  }

  const errors = [];
  const npmrcPath = path.join(rootDir, '.npmrc');
  if (!fs.existsSync(npmrcPath)) {
    errors.push('.npmrc is missing (expected `save-exact=true`)');
  } else {
    const npmrcContent = fs.readFileSync(npmrcPath, 'utf8');
    if (!/^\s*save-exact\s*=\s*true\s*$/m.test(npmrcContent)) {
      errors.push('.npmrc must contain `save-exact=true`');
    }
  }

  const ignorePrefixes = config.guardrails.exactVersionIgnorePaths || [];
  const packageFiles = findPackageJsonFiles(rootDir, rootDir, ignorePrefixes);

  if (packageFiles.length === 0) {
    errors.push('No package.json files found to verify');
  }

  for (const { fullPath, relPath } of packageFiles) {
    let pkg;
    try {
      pkg = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      errors.push(`${relPath}: invalid JSON (${err.message})`);
      continue;
    }

    for (const section of DEP_SECTIONS) {
      const deps = pkg[section];
      if (!deps || typeof deps !== 'object') continue;
      for (const [depName, specifier] of Object.entries(deps)) {
        if (!isExactVersionSpecifier(specifier)) {
          errors.push(
            `${relPath} -> ${section}.${depName}: "${specifier}" is not an exact version (remove ^, ~, ranges, or dist-tags)`
          );
        }
      }
    }
  }

  return { skipped: false, errors, checkedFiles: packageFiles.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const result = checkExactVersions();
    if (result.skipped) {
      console.log('[skip] exactNpmVersions guardrail is disabled in ai-sdlc.config.json');
      process.exit(0);
    }
    if (result.errors.length > 0) {
      console.error(`[FAIL] Exact dependency version check failed (${result.errors.length} issue(s)):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }
    console.log(`[ok] Exact dependency versions verified across ${result.checkedFiles} package.json file(s) and .npmrc`);
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
