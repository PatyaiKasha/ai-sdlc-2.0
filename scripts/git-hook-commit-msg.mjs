import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

export function validateCommitSubject(rawMessage, config) {
  const firstLine = rawMessage
    .split(/\r?\n/)
    .map((line) => line.trimEnd())
    .find((line) => line.length > 0 && !line.startsWith('#'));

  if (!firstLine) {
    return { valid: false, subject: '', reason: 'Commit message is empty' };
  }

  if (/^Merge (?:pull request|branch|remote-tracking branch) /.test(firstLine)) {
    return { valid: true, subject: firstLine };
  }

  const regex = new RegExp(config.git.commitPattern);
  if (!regex.test(firstLine)) {
    return {
      valid: false,
      subject: firstLine,
      reason: `Commit subject "${firstLine}" does not match pattern /${config.git.commitPattern}/ (expected e.g. "${config.git.commitExample}")`,
    };
  }

  return { valid: true, subject: firstLine };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const msgFile = process.argv[2];
    if (!msgFile) {
      throw new Error('Missing commit message file path argument');
    }
    const config = loadConfig({ rootDir: DEFAULT_ROOT });
    const content = fs.readFileSync(msgFile, 'utf8');
    const result = validateCommitSubject(content, config);
    if (!result.valid) {
      console.error(`[FAIL] commit-msg hook rejected commit:\n  ${result.reason}`);
      process.exit(1);
    }
    console.log(`[ok] commit-msg valid: ${result.subject}`);
  } catch (err) {
    console.error(`[FAIL] commit-msg hook error: ${err.message}`);
    process.exit(1);
  }
}
