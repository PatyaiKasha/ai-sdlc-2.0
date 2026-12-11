import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const STEPS = [
  { name: 'Config validation (fail-loud)', args: ['scripts/load-config.mjs'] },
  { name: 'Exact npm versions (.npmrc + package.json)', args: ['scripts/check-exact-versions.mjs'] },
  { name: 'Line endings (CRLF)', args: ['scripts/check-crlf.mjs'] },
  { name: 'Template portability', args: ['scripts/check-template-portability.mjs'] },
  { name: 'Template lint', args: ['scripts/lint-template.mjs'] },
  { name: 'Unit tests', args: ['--test', 'scripts/guardrails.test.mjs', 'scripts/run-evals.test.mjs'] },
  { name: 'Agent evals (5 cases)', args: ['scripts/run-evals.mjs'] },
  { name: 'Template build check', args: ['scripts/build-check.mjs'] },
];

for (const step of STEPS) {
  console.log(`\n==> ${step.name}`);
  try {
    execFileSync(process.execPath, step.args, { cwd: ROOT, stdio: 'inherit' });
  } catch (err) {
    console.error(`\n[FAIL] Verification stopped at step "${step.name}" (exit code ${err.status ?? 1})`);
    process.exit(err.status || 1);
  }
}

console.log('\n[PASS] All AI-SDLC verification checks succeeded.');
