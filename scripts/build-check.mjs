import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const REQUIRED_FOUNDATION_FILES = [
  'AGENTS.md',
  'ai-sdlc.config.json',
  'ai-sdlc.config.schema.json',
  '.npmrc',
  '.gitattributes',
  '.editorconfig',
  '.cursor/rules/00-core.mdc',
  '.cursor/rules/10-git-and-safety.mdc',
  '.cursor/rules/20-code-quality.mdc',
  '.githooks/commit-msg',
  '.githooks/pre-push',
  '.github/CODEOWNERS',
  '.github/workflows/ai-guardrails.yml',
  'docs/intents/TEMPLATE.md',
  'docs/ai-sdlc/sync-automations.md',
  'scripts/load-config.mjs',
  'scripts/check-exact-versions.mjs',
  'scripts/check-crlf.mjs',
  'scripts/check-template-portability.mjs',
  'scripts/check-pr-guardrails.mjs',
  'scripts/verify.mjs',
];

loadConfig({ rootDir: ROOT });

const missing = REQUIRED_FOUNDATION_FILES.filter((relPath) => !fs.existsSync(path.join(ROOT, relPath)));
if (missing.length > 0) {
  console.error(`[FAIL] Missing required template foundation file(s):`);
  for (const relPath of missing) {
    console.error(`  - ${relPath}`);
  }
  process.exit(1);
}

console.log(`[ok] Template structure verified (${REQUIRED_FOUNDATION_FILES.length} required files present)`);
