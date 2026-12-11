import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

const BINARY_EXTENSIONS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.pdf',
  '.woff', '.woff2', '.ttf', '.eot', '.zip', '.gz', '.tar',
  '.mp4', '.mp3', '.wav', '.exe', '.dll', '.so', '.dylib',
]);

const LF_REQUIRED_EXTENSIONS = new Set(['.sh']);
const LF_REQUIRED_PREFIXES = ['.githooks/'];

function isBinaryBuffer(buf) {
  const limit = Math.min(buf.length, 8192);
  for (let i = 0; i < limit; i += 1) {
    if (buf[i] === 0) return true;
  }
  return false;
}

function listCandidateFiles(rootDir) {
  const gitOutput = execFileSync(
    'git',
    ['ls-files', '--cached', '--others', '--exclude-standard', '-z'],
    { cwd: rootDir, encoding: 'utf8' }
  );
  return gitOutput
    .split('\0')
    .filter(Boolean)
    .map((p) => p.replace(/\\/g, '/'));
}

function isExempt(relPath, exemptPaths) {
  return exemptPaths.some((prefix) => {
    const normalized = prefix.replace(/\\/g, '/');
    return relPath === normalized || relPath.startsWith(normalized);
  });
}

function requiresLf(relPath) {
  if (LF_REQUIRED_PREFIXES.some((prefix) => relPath.startsWith(prefix))) return true;
  return LF_REQUIRED_EXTENSIONS.has(path.extname(relPath).toLowerCase());
}

export function checkLineEndings({ rootDir = DEFAULT_ROOT, config = loadConfig({ rootDir }), files = null } = {}) {
  const expectedEol = config.guardrails.lineEndings;
  const exemptPaths = config.guardrails.crlfExemptPaths || [];
  const candidateFiles = files ?? listCandidateFiles(rootDir);

  const errors = [];
  let checkedFiles = 0;

  for (const relPath of candidateFiles) {
    const fullPath = path.join(rootDir, relPath);
    if (!fs.existsSync(fullPath)) continue;
    const stat = fs.lstatSync(fullPath);
    if (!stat.isFile() || stat.isSymbolicLink()) continue;

    const ext = path.extname(relPath).toLowerCase();
    if (BINARY_EXTENSIONS.has(ext)) continue;

    const buffer = fs.readFileSync(fullPath);
    if (buffer.length === 0 || isBinaryBuffer(buffer)) continue;

    checkedFiles += 1;
    const content = buffer.toString('utf8');

    if (requiresLf(relPath)) {
      if (content.includes('\r')) {
        errors.push(`${relPath}: POSIX shell/hook file must use LF line endings (found CR/CRLF)`);
      }
      continue;
    }

    if (isExempt(relPath, exemptPaths)) {
      continue;
    }

    if (expectedEol === 'crlf') {
      const bareLfLines = [];
      let lineNumber = 1;
      for (let i = 0; i < content.length; i += 1) {
        if (content[i] === '\n') {
          if (i === 0 || content[i - 1] !== '\r') {
            bareLfLines.push(lineNumber);
          }
          lineNumber += 1;
        }
      }
      if (bareLfLines.length > 0) {
        const sample = bareLfLines.slice(0, 5).join(', ');
        const suffix = bareLfLines.length > 5 ? ` (+${bareLfLines.length - 5} more)` : '';
        errors.push(`${relPath}: found bare LF instead of CRLF on line(s) ${sample}${suffix}`);
      }
    } else if (expectedEol === 'lf') {
      if (content.includes('\r')) {
        errors.push(`${relPath}: found CR/CRLF instead of LF`);
      }
    }
  }

  return { errors, checkedFiles, expectedEol };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const result = checkLineEndings();
    if (result.errors.length > 0) {
      console.error(`[FAIL] Line ending (${result.expectedEol.toUpperCase()}) check failed (${result.errors.length} file(s)):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }
    console.log(`[ok] Line endings (${result.expectedEol.toUpperCase()}) verified across ${result.checkedFiles} text file(s)`);
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
