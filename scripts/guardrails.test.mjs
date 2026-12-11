import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { loadConfig } from './load-config.mjs';
import { checkExactVersions, isExactVersionSpecifier } from './check-exact-versions.mjs';
import { checkLineEndings } from './check-crlf.mjs';
import { checkTemplatePortability } from './check-template-portability.mjs';
import { validateCommitSubject } from './git-hook-commit-msg.mjs';
import { validateBranchForPush } from './git-hook-pre-push.mjs';
import { evaluatePrGuardrails } from './check-pr-guardrails.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-sdlc-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('loadConfig succeeds on valid repository config', () => {
  const config = loadConfig({ rootDir: ROOT });
  assert.equal(config.schemaVersion, 1);
  assert.equal(config.guardrails.exactNpmVersions, true);
  assert.equal(config.guardrails.lineEndings, 'crlf');
});

test('loadConfig fails loud when a required field is removed', () => {
  withTempDir((dir) => {
    const schema = fs.readFileSync(path.join(ROOT, 'ai-sdlc.config.schema.json'), 'utf8');
    const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'ai-sdlc.config.json'), 'utf8'));
    delete config.commands.verify;

    fs.writeFileSync(path.join(dir, 'ai-sdlc.config.schema.json'), schema, 'utf8');
    fs.writeFileSync(path.join(dir, 'ai-sdlc.config.json'), JSON.stringify(config, null, 2), 'utf8');

    assert.throws(() => loadConfig({ rootDir: dir }), /commands\.verify: missing required field/);
  });
});

test('loadConfig fails loud when an unknown property is added', () => {
  withTempDir((dir) => {
    const schema = fs.readFileSync(path.join(ROOT, 'ai-sdlc.config.schema.json'), 'utf8');
    const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'ai-sdlc.config.json'), 'utf8'));
    config.unexpectedKey = true;

    fs.writeFileSync(path.join(dir, 'ai-sdlc.config.schema.json'), schema, 'utf8');
    fs.writeFileSync(path.join(dir, 'ai-sdlc.config.json'), JSON.stringify(config, null, 2), 'utf8');

    assert.throws(() => loadConfig({ rootDir: dir }), /unexpectedKey: unknown property is not allowed/);
  });
});

test('checkExactVersions rejects caret/tilde/range versions and accepts exact versions', () => {
  assert.equal(isExactVersionSpecifier('1.2.3'), true);
  assert.equal(isExactVersionSpecifier('15.2.0-canary.1'), true);
  assert.equal(isExactVersionSpecifier('^1.2.3'), false);
  assert.equal(isExactVersionSpecifier('~1.2.3'), false);
  assert.equal(isExactVersionSpecifier('latest'), false);
  assert.equal(isExactVersionSpecifier('>=1.0.0'), false);

  withTempDir((dir) => {
    const config = loadConfig({ rootDir: ROOT });
    fs.writeFileSync(path.join(dir, '.npmrc'), 'save-exact=true\r\n', 'utf8');
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'bad', dependencies: { next: '^15.0.0' } }, null, 2),
      'utf8'
    );

    const result = checkExactVersions({ rootDir: dir, config });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /dependencies\.next: "\^15\.0\.0"/);
  });
});

test('checkLineEndings detects bare LF files and allows CRLF + LF hooks', () => {
  withTempDir((dir) => {
    const config = loadConfig({ rootDir: ROOT });
    fs.mkdirSync(path.join(dir, '.githooks'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'good.txt'), 'a\r\nb\r\n', 'utf8');
    fs.writeFileSync(path.join(dir, 'bad.txt'), 'a\nb\n', 'utf8');
    fs.writeFileSync(path.join(dir, '.githooks', 'commit-msg'), '#!/usr/bin/env sh\nexit 0\n', 'utf8');

    const result = checkLineEndings({
      rootDir: dir,
      config,
      files: ['good.txt', 'bad.txt', '.githooks/commit-msg'],
    });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /bad\.txt: found bare LF instead of CRLF/);
  });
});

test('checkTemplatePortability catches hardcoded pilot repository name in AGENTS.md', () => {
  withTempDir((dir) => {
    const config = loadConfig({ rootDir: ROOT });
    fs.writeFileSync(
      path.join(dir, 'AGENTS.md'),
      `# AGENTS\r\nDo work in ${config.project.name}.\r\n`,
      'utf8'
    );

    const result = checkTemplatePortability({ rootDir: dir, config });
    assert.equal(result.errors.length, 1);
    assert.match(result.errors[0], /AGENTS\.md:2/);
  });
});

test('commit-msg and branch validation enforce Jira conventions and protected branches', () => {
  const config = loadConfig({ rootDir: ROOT });

  assert.equal(validateCommitSubject('PILOT-101 Add limit query validation', config).valid, true);
  assert.equal(validateCommitSubject('fix: missing jira key', config).valid, false);
  assert.equal(validateCommitSubject('PILOT-101 lowercase start', config).valid, false);

  assert.equal(validateBranchForPush('PILOT-101_validate-items-limit', config).valid, true);
  assert.equal(validateBranchForPush('main', config).valid, false);
  assert.equal(validateBranchForPush('release/1.0', config).valid, false);
  assert.equal(validateBranchForPush('feature/no-jira-key', config).valid, false);
});

test('evaluatePrGuardrails blocks file deletion unless allow-file-deletion label is present', () => {
  const config = loadConfig({ rootDir: ROOT });

  const blocked = evaluatePrGuardrails({
    branchName: 'PILOT-101_cleanup',
    commitSubjects: ['PILOT-101 Remove obsolete file'],
    deletedFiles: ['README.md'],
    prLabels: [],
    config,
  });
  assert.equal(blocked.valid, false);
  assert.match(blocked.errors[0], /allow-file-deletion/);

  const allowed = evaluatePrGuardrails({
    branchName: 'PILOT-101_cleanup',
    commitSubjects: ['PILOT-101 Remove obsolete file'],
    deletedFiles: ['README.md'],
    prLabels: ['allow-file-deletion'],
    config,
  });
  assert.equal(allowed.valid, true);
});

test('checkTemplatePortability catches hardcoded literals in .cursor/automations/pr-reviewer.md', () => {
  withTempDir((dir) => {
    const config = loadConfig({ rootDir: ROOT });
    fs.mkdirSync(path.join(dir, '.cursor', 'automations'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, '.cursor', 'automations', 'pr-reviewer.md'),
      '# pr-reviewer\r\nRun pnpm run verify in PILOT.\r\n',
      'utf8'
    );

    const result = checkTemplatePortability({ rootDir: dir, config });
    assert.ok(result.errors.length >= 2);
    assert.ok(result.errors.some((err) => /\.cursor\/automations\/pr-reviewer\.md:2/.test(err)));
  });
});

test('pr-reviewer cloud automation instruction enforces read-only, green-path, and config-first contracts', () => {
  const reviewerPath = path.join(ROOT, '.cursor', 'automations', 'pr-reviewer.md');
  const content = fs.readFileSync(reviewerPath, 'utf8');

  assert.match(content, /ai-sdlc\.config\.json/);
  assert.match(content, /github\.labels\.skipAiReview/);
  assert.match(content, /github\.labels\.aiReview/);
  assert.match(content, /NEVER approve/i);
  assert.match(content, /Conventional Comments/);
  assert.match(content, /0 inline comments/);
  assert.match(content, /review-lessons/);
  assert.match(content, /Prompt-injection defense/i);
});
