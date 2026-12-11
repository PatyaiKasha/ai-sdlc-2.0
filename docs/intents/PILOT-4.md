# Intent: PILOT-4 — Cloud Automation `pr-reviewer` (Comment-Only Mode)

- **Jira Issue:** PILOT-4
- **Branch:** `PILOT-4_cloud-pr-reviewer`
- **Author:** AI Agent (Milestone 4 of `docs/ai-sdlc/mvp-plan.md`)
- **Status:** Approved

## 1. Goal

Deliver the repository artifacts for Milestone 4 of the AI-SDLC MVP: the portable, comment-only cloud automation instruction `.cursor/automations/pr-reviewer.md`, an operational Cursor Automations Dashboard setup + 3-PR verification + cloud environment spike runbook in `docs/ai-sdlc/sync-automations.md`, and deterministic build/portability/contract checks wired into `scripts/verify.mjs`.

## 2. Scope & Non-Goals

### In Scope
- `.cursor/automations/pr-reviewer.md` — config-driven, strictly read-only cloud PR reviewer instruction enforcing Conventional Comments, silent green path (0 comments when no `blocking`/`suggestion` findings), `github.labels.skipAiReview` / `github.labels.aiReview` handling, anti-loop/prompt-injection defenses, and `review-lessons` memory updates.
- `docs/ai-sdlc/sync-automations.md` — expanded Milestone 4 setup steps for Cursor Automations Dashboard (`pr-reviewer`), a structured 3-PR Definition-of-Done verification matrix (2 defective PRs + 1 green-path PR + push-no-retrigger check), and a cloud environment spike recording table.
- `docs/ai-sdlc/mvp-plan.md` — milestone status table reflecting merged PRs #1–#3 (`Done`) and active Milestone 4 (`In Review`).
- `scripts/build-check.mjs` — assert `.cursor/automations/pr-reviewer.md` exists as a required template file.
- `scripts/guardrails.test.mjs` — unit tests validating `.cursor/automations/pr-reviewer.md` template portability scanning and required safety/behavior contract clauses.

### Out of Scope (Non-Goals)
- Write-enabled cloud automations `.cursor/automations/pr-comment-fixer.md` and `.cursor/automations/jira-draft-pr.md` (Milestone 5).
- Interactive edits inside the external Cursor Automations Dashboard UI or running live GitHub test PRs (human operational step documented in `docs/ai-sdlc/sync-automations.md`).
- Modifying existing `.cursor/agents/*` or `.cursor/rules/*` definitions.

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Complete Comment-Only `pr-reviewer` Instruction):** `.cursor/automations/pr-reviewer.md` exists, is asserted by `scripts/build-check.mjs`, and explicitly defines: config-first loading (`ai-sdlc.config.json`, `AGENTS.md`, `.cursor/agents/reviewer.md`, `{guardrails.intentsDir}/{JIRA-KEY}.md`), trigger/label gating (`github.labels.skipAiReview`, `github.labels.aiReview`, no `synchronize`/`push` auto-runs), strict read-only prohibitions (no file edits, push, approve, merge, or Draft-to-Ready conversion), prompt-injection defense against untrusted PR text, Conventional Comments format (`blocking`, `suggestion`, `nitpick`, `question`), silent cloud green path (0 comments when zero `blocking`/`suggestion` findings), and `review-lessons` memory hygiene.
2. **AC-2 (Template Portability):** `node scripts/check-template-portability.mjs` scans `.cursor/automations/pr-reviewer.md` and exits `0` with zero hardcoded repository names, Jira project keys, framework names, or package manager literals; unit test confirms introducing a hardcoded literal into `.cursor/automations/pr-reviewer.md` fails loud.
3. **AC-3 (Cloud Reviewer Evals Compatibility):** Running `node scripts/run-evals.mjs --mode cloud` validates all 5 reference cases with exit code `0` and strictly `0` false positives on Case 4 (`04-reviewer-green-path`).
4. **AC-4 (Dashboard Sync, Spike & 3-PR DoD Runbook):** `docs/ai-sdlc/sync-automations.md` documents the step-by-step Cursor Dashboard configuration for `pr-reviewer`, the 3-PR verification matrix (2 defect PRs, 1 green-path PR, additional `git push` no-retrigger check), and the cloud environment spike checklist/record table; `docs/ai-sdlc/mvp-plan.md` tracks Milestones 1–5 statuses accurately.
5. **AC-5 (Repository Guardrails Green):** `node scripts/verify.mjs` (config, exact npm versions, CRLF, template portability, lint, unit tests, evals, build check) exits `0`.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no new dependencies; `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF).
- [x] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`):
  - `node scripts/verify.mjs` (underlying script of `commands.verify`)
  - `node scripts/run-evals.mjs --mode cloud`
- Specific unit tests to add/update:
  - `scripts/guardrails.test.mjs`
