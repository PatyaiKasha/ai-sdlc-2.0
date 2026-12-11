import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const IGNORED_DIRS = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage']);

function walk(dir, results = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORED_DIRS.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath, results);
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }
  return results;
}

const files = walk(ROOT);
const errors = [];
let jsChecked = 0;
let jsonChecked = 0;

for (const fullPath of files) {
  const relPath = path.relative(ROOT, fullPath).split(path.sep).join('/');
  if (fullPath.endsWith('.mjs') || fullPath.endsWith('.js')) {
    jsChecked += 1;
    try {
      execFileSync(process.execPath, ['--check', fullPath], { stdio: 'pipe' });
    } catch (err) {
      errors.push(`${relPath}: JS syntax error (${err.stderr?.toString('utf8').trim() || err.message})`);
    }
  } else if (fullPath.endsWith('.json')) {
    jsonChecked += 1;
    try {
      JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    } catch (err) {
      errors.push(`${relPath}: invalid JSON (${err.message})`);
    }
  }
}

if (errors.length > 0) {
  console.error(`[FAIL] Template lint failed (${errors.length} error(s)):`);
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`[ok] Lint passed (${jsChecked} JS file(s), ${jsonChecked} JSON file(s))`);
