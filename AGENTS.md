# AGENTS.md

Universal operating instructions for all local and cloud AI agents working in this repository.

## 1. Config-First & Fail-Loud

1. Before planning, editing, or running commands, read `ai-sdlc.config.json` at the repository root.
2. Treat `ai-sdlc.config.json` as the single source of truth for stack details, branch/commit conventions, protected branches, Jira settings, GitHub labels, and verification commands (`commands.lint`, `commands.typecheck`, `commands.test`, `commands.build`, `commands.verify`).
3. **Fail loud:** If `ai-sdlc.config.json` is missing, malformed, or lacks a required field, stop immediately and report the exact error. Never invent default values or silent fallbacks.
4. **No guessing on ambiguity:** If task requirements or acceptance criteria are missing, contradictory, or ambiguous, stop and ask structured questions instead of assuming behavior.

## 2. Intent-Driven Workflow

1. Every non-trivial task starts with an intent document at `{guardrails.intentsDir}/{JIRA-KEY}.md` created from `docs/intents/TEMPLATE.md`.
2. Verify that every acceptance criterion in `{guardrails.intentsDir}/{JIRA-KEY}.md` is concrete and testable before writing code.
3. Keep changes strictly scoped to the task intent. Do not refactor unrelated code or add unrequested features.

## 3. Hard Safety & Git Boundaries

These boundaries are enforced technically by local hooks, CI guardrails, and repository rulesets, and must never be bypassed:

- **Protected branches:** Never commit or push directly to `git.baseBranch` or any pattern in `git.protectedBranches`. Never force-push.
- **Branch naming:** Use `{JIRA-KEY}_{description}` matching `git.branchPattern` (for example: `PROJ-123_validate-input-limit`).
- **Commit format:** Make atomic commits formatted as `{JIRA-KEY} <Imperative summary>` matching `git.commitPattern` (for example: `PROJ-123 Add limit query validation`).
- **File deletions:** Never delete files unless explicitly authorized by a human and (for PRs) the configured `github.labels.allowFileDeletion` label is applied.
- **Human-only PR actions:** Agents must NEVER approve PRs, merge PRs, enable auto-merge, or mark Draft PRs as Ready for Review.
- **Secrets:** Never read, print, hardcode, or commit secrets, tokens, `.env` values, or credentials.

## 4. Code Quality & Technical Invariants

- **Exact dependency versions:** When `guardrails.exactNpmVersions` is `true`, install and declare exact package versions only (no `^`, `~`, `*`, `latest`, or range operators) and keep `save-exact=true` in `.npmrc`.
- **Line endings:** Follow `guardrails.lineEndings` (CRLF for project files as defined in `.gitattributes` and `.editorconfig`; LF only for explicitly exempted POSIX shell/hook files).
- **Fail-loud error handling:** Validate inputs and configuration explicitly; return or throw clear errors on invalid state. Never silently fall back to defaults that hide invalid input or broken configuration.
- **Verification before handoff:** Always run `commands.verify` from `ai-sdlc.config.json` before pushing or claiming work is ready, and report the exact command results.
- **Code review format:** Write review feedback in Conventional Comments format (`blocking`, `suggestion`, `nitpick`, `question`). If there are no `blocking` or `suggestion` issues, follow the green path (stay silent — zero noise comments).

## 5. Template Portability

Do not hardcode repository names, Jira project keys, framework names, or package manager names in `AGENTS.md` or under `.cursor/`. Always refer to `ai-sdlc.config.json`.
