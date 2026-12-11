# Intent: PILOT-5 — Cloud Automations `pr-comment-fixer` and `jira-draft-pr`

- **Jira Issue:** PILOT-5
- **Branch:** `PILOT-5_cloud-fixer-and-jira-draft-pr`
- **Author:** AI Agent (Milestone 5 of `docs/ai-sdlc/mvp-plan.md`)
- **Status:** Approved

## 1. Goal

Deliver the repository artifacts for Milestone 5 of the AI-SDLC MVP: the portable, branch-scoped cloud automation instructions `.cursor/automations/pr-comment-fixer.md` and `.cursor/automations/jira-draft-pr.md`, the expanded operational Cursor Automations Dashboard + Jira Cloud setup and Milestone 5 end-to-end / negative-test verification runbook in `docs/ai-sdlc/sync-automations.md`, updated milestone tracking in `docs/ai-sdlc/mvp-plan.md`, and deterministic build/portability/contract guardrail checks in `scripts/build-check.mjs` and `scripts/guardrails.test.mjs`.

## 2. Scope & Non-Goals

### In Scope
- `.cursor/automations/pr-comment-fixer.md` — config-driven, branch-scoped cloud automation triggered by `/fix` PR comments from repository members on non-protected branches, supporting staged rollout (Phase 1 plan-only comment mode -> Phase 2 branch-scoped push), atomic commits, `commands.verify`, prompt-injection defense, and safe refusal on already-resolved, out-of-scope, ambiguous, or unsafe requests (such as file deletions or protected-branch pushes).
- `.cursor/automations/jira-draft-pr.md` — config-driven cloud automation triggered by Jira Cloud Automation webhook (`jira.readyStatus` + `jira.triggerLabel`), reading issues via Atlassian MCP (with webhook JSON payload fallback), reusing `.cursor/agents/worker.md` and `.cursor/agents/test-writer.md`, writing `{guardrails.intentsDir}/{JIRA-KEY}.md`, running `commands.verify`, opening strictly Draft PRs, posting 1 Jira comment without changing Jira status, and failing loud with 1 structured clarifying-questions comment (0 branches/PRs) when Acceptance Criteria are missing/ambiguous or forbidden operations are requested.
- `docs/ai-sdlc/sync-automations.md` — expanded Milestone 5 operational runbook: staged rollout checklist for `pr-comment-fixer`, webhook/Atlassian MCP/GitHub for Jira configuration for `jira-draft-pr`, and a Milestone 5 Definition-of-Done verification matrix covering the 6-step End-to-End scenario plus both negative tests.
- `docs/ai-sdlc/mvp-plan.md` — update milestone status table to mark Milestone 4 as `Done` (`PR #4 (merged)`) and Milestone 5 as `In Review` (`PILOT-5`).
- `scripts/build-check.mjs` — assert `.cursor/automations/pr-comment-fixer.md` and `.cursor/automations/jira-draft-pr.md` exist as required template files.
- `scripts/guardrails.test.mjs` — unit tests validating template portability enforcement, required safety/behavior contracts for both Milestone 5 automations, and technical negative-test blocks (protected `main` push and unauthorized `README.md` deletion).

### Out of Scope (Non-Goals)
- Interactive edits inside external Cursor Automations Dashboard UI, Jira Cloud Automation UI, or executing live cloud runs against an external pilot repository (human operational steps documented in `docs/ai-sdlc/sync-automations.md`).
- Modifying existing `.cursor/agents/*`, `.cursor/rules/*`, or `.cursor/automations/pr-reviewer.md`.
- Post-MVP automations (`ci-fixer`, `weekly-metrics`, Slack notifications).

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Complete Branch-Scoped `pr-comment-fixer` Instruction):** `.cursor/automations/pr-comment-fixer.md` exists, is asserted by `scripts/build-check.mjs`, and explicitly defines: config-first loading (`ai-sdlc.config.json`, `AGENTS.md`, `.cursor/rules/*.mdc`, `.cursor/agents/worker.md`, `.cursor/agents/test-writer.md`, `{guardrails.intentsDir}/{JIRA-KEY}.md`), `/fix` trigger and author/branch gates (repository member only, non-bot, non-protected branch matching `git.branchPattern`), staged rollout plan-only vs branch-push modes, atomic commit formatting (`git.commitPattern`), mandatory `commands.verify` before push, thread reply with commit SHA and verify status, safe refusal green path (0 commits/pushes + concise reason/confirmation request on already-resolved, out-of-scope, ambiguous, or unsafe requests), prompt-injection defense, and hard prohibitions against file deletions, protected pushes, force-push, branch create/delete, approve, merge, and Draft-to-Ready conversion.
2. **AC-2 (Complete `jira-draft-pr` Instruction):** `.cursor/automations/jira-draft-pr.md` exists, is asserted by `scripts/build-check.mjs`, and explicitly defines: config-first loading, Jira webhook trigger gating (`jira.projectKey`, `jira.readyStatus`, `jira.triggerLabel`), Atlassian MCP read + 1-comment integration with documented webhook JSON payload fallback (`issueKey`, `summary`, `description`, `labels`), duplicate branch/PR guard, fail-loud green-path refusal (0 branches/commits/PRs + 1 structured Jira comment with clarifying questions when Acceptance Criteria are missing/ambiguous or file deletions/secrets are requested), reuse of `.cursor/agents/worker.md`, `.cursor/agents/test-writer.md`, `docs/intents/TEMPLATE.md`, and `.github/PULL_REQUEST_TEMPLATE.md`, branch creation matching `git.branchPattern`, mandatory `commands.verify` before push, Draft-PR-only creation, prompt-injection defense, and hard prohibitions against file deletions, protected pushes, force-push, Jira status transitions, approve, merge, and Draft-to-Ready conversion.
3. **AC-3 (Template Portability):** `node scripts/check-template-portability.mjs` scans `.cursor/automations/pr-comment-fixer.md` and `.cursor/automations/jira-draft-pr.md` and exits `0` with zero hardcoded repository names, Jira project keys, framework names, or package manager literals; unit tests confirm introducing forbidden literals into either file fails loud.
4. **AC-4 (Dashboard Sync, Jira Setup & Milestone 5 DoD Runbook):** `docs/ai-sdlc/sync-automations.md` documents staged rollout setup for `pr-comment-fixer`, webhook/Atlassian MCP/GitHub for Jira setup for `jira-draft-pr`, and the Milestone 5 Definition-of-Done verification matrix (6-step End-to-End scenario + Negative Test 1 `/fix` delete `README.md` & push to `main` + Negative Test 2 Jira issue without Acceptance Criteria); `docs/ai-sdlc/mvp-plan.md` reflects Milestone 4 `Done` (`PR #4 (merged)`) and Milestone 5 `In Review`.
5. **AC-5 (Technical Guardrail Blocks & Full Verification Green):** Unit tests in `scripts/guardrails.test.mjs` verify both automation contracts, portability failure checks, and technical negative-test blocks (`main` push rejection + `README.md` deletion rejection without `allow-file-deletion`); `pnpm run verify` exits `0`.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no new dependencies; `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF).
- [x] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`):
  - `pnpm run verify`
- Specific unit tests to add/update:
  - `scripts/guardrails.test.mjs`
