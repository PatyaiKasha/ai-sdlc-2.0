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
  '.cursor/agents/worker.md',
  '.cursor/agents/test-writer.md',
  '.cursor/agents/qa.md',
  '.cursor/agents/reviewer.md',
  '.cursor/commands/start-task.md',
  '.cursor/commands/verify.md',
  '.cursor/commands/self-review.md',
  '.cursor/commands/open-draft-pr.md',
  '.cursor/automations/pr-reviewer.md',
  '.cursor/automations/pr-comment-fixer.md',
  '.cursor/automations/jira-draft-pr.md',
  '.cursor/mcp.json.example',
  '.githooks/commit-msg',
  '.githooks/pre-push',
  '.github/CODEOWNERS',
  '.github/PULL_REQUEST_TEMPLATE.md',
  '.github/workflows/ai-guardrails.yml',
  'docs/intents/TEMPLATE.md',
  'docs/ai-sdlc/sync-automations.md',
  'scripts/load-config.mjs',
  'scripts/check-exact-versions.mjs',
  'scripts/check-crlf.mjs',
  'scripts/check-template-portability.mjs',
  'scripts/check-pr-guardrails.mjs',
  'scripts/run-evals.mjs',
  'scripts/verify.mjs',
  'evals/README.md',
  'evals/cases/01-reviewer-logic-bug/case.json',
  'evals/cases/02-reviewer-silent-fallback/case.json',
  'evals/cases/03-reviewer-exact-npm-crlf/case.json',
  'evals/cases/04-reviewer-green-path/case.json',
  'evals/cases/05-test-writer-intent-tests/case.json',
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
