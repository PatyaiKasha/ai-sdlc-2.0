import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './load-config.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_ROOT = path.resolve(__dirname, '..');

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function collectFiles(rootDir, scanPaths) {
  const files = [];
  for (const rel of scanPaths) {
    const target = path.join(rootDir, rel);
    if (!fs.existsSync(target)) continue;
    const stat = fs.statSync(target);
    if (stat.isFile()) {
      files.push({ fullPath: target, relPath: rel.replace(/\\/g, '/') });
    } else if (stat.isDirectory()) {
      const stack = [target];
      while (stack.length > 0) {
        const current = stack.pop();
        for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
          const fullPath = path.join(current, entry.name);
          if (entry.isDirectory()) {
            stack.push(fullPath);
          } else if (entry.isFile()) {
            files.push({
              fullPath,
              relPath: path.relative(rootDir, fullPath).split(path.sep).join('/'),
            });
          }
        }
      }
    }
  }
  return files;
}

function buildForbiddenMatchers(config) {
  const matchers = [];
  const seen = new Set();

  const addLiteral = (value, { reason, wordBoundary = false, caseSensitive = false }) => {
    if (!value || typeof value !== 'string') return;
    const trimmed = value.trim();
    if (!trimmed) return;
    const key = `${trimmed.toLowerCase()}|${wordBoundary}|${caseSensitive}`;
    if (seen.has(key)) return;
    seen.add(key);

    const escaped = escapeRegExp(trimmed);
    const pattern = wordBoundary ? `(?<![A-Za-z0-9_-])${escaped}(?![A-Za-z0-9_-])` : escaped;
    matchers.push({
      label: trimmed,
      reason,
      regex: new RegExp(pattern, caseSensitive ? '' : 'i'),
    });
  };

  addLiteral(config.project.name, { reason: 'hardcoded project.name from ai-sdlc.config.json' });
  addLiteral(config.project.repository, { reason: 'hardcoded project.repository from ai-sdlc.config.json' });

  const repoShortName = config.project.repository.split('/')[1];
  if (repoShortName && repoShortName !== config.project.name) {
    addLiteral(repoShortName, { reason: 'hardcoded repository short name from ai-sdlc.config.json' });
  }

  addLiteral(config.jira.projectKey, {
    reason: 'hardcoded jira.projectKey from ai-sdlc.config.json',
    wordBoundary: true,
    caseSensitive: true,
  });

  for (const literal of config.guardrails.portabilityForbiddenLiterals || []) {
    addLiteral(literal, {
      reason: 'forbidden stack/tool literal (must come from ai-sdlc.config.json)',
      wordBoundary: true,
      caseSensitive: false,
    });
  }

  return matchers;
}

export function checkTemplatePortability({ rootDir = DEFAULT_ROOT, config = loadConfig({ rootDir }) } = {}) {
  const scanPaths = config.guardrails.portabilityScanPaths;
  const files = collectFiles(rootDir, scanPaths);
  const matchers = buildForbiddenMatchers(config);
  const errors = [];

  if (files.length === 0) {
    errors.push(`No template files found under portabilityScanPaths: ${scanPaths.join(', ')}`);
    return { errors, checkedFiles: 0 };
  }

  for (const { fullPath, relPath } of files) {
    const content = fs.readFileSync(fullPath, 'utf8');
    const lines = content.split(/\r?\n/);

    lines.forEach((line, index) => {
      for (const matcher of matchers) {
        if (matcher.regex.test(line)) {
          errors.push(
            `${relPath}:${index + 1}: contains "${matcher.label}" (${matcher.reason})`
          );
        }
      }
    });
  }

  return { errors, checkedFiles: files.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  try {
    const result = checkTemplatePortability();
    if (result.errors.length > 0) {
      console.error(`[FAIL] Template portability check failed (${result.errors.length} violation(s)):`);
      for (const err of result.errors) {
        console.error(`  - ${err}`);
      }
      process.exit(1);
    }
    console.log(`[ok] Template portability verified across ${result.checkedFiles} file(s)`);
  } catch (err) {
    console.error(`[FAIL] ${err.message}`);
    process.exit(1);
  }
}
