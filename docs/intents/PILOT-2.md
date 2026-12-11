# Intent: PILOT-2 — Local Cursor Agent Roles, IDE Commands, PR Template, and Atlassian MCP Example

- **Jira Issue:** PILOT-2
- **Branch:** `PILOT-2_local-agents-and-commands`
- **Author:** AI Agent (Milestone 2 of `docs/ai-sdlc/mvp-plan.md`)
- **Status:** Approved

## 1. Goal

Deliver the complete Milestone 2 local AI-SDLC workflow layer in Cursor: four reusable agent role definitions (`worker`, `test-writer`, `qa`, `reviewer`), four interactive IDE commands (`/start-task`, `/verify`, `/self-review`, `/open-draft-pr`), a Pull Request template, and a safe Atlassian MCP configuration example with zero hardcoded repository/stack specifics.

## 2. Scope & Non-Goals

### In Scope
- `.cursor/agents/worker.md`
- `.cursor/agents/test-writer.md`
- `.cursor/agents/qa.md`
- `.cursor/agents/reviewer.md`
- `.cursor/commands/start-task.md`
- `.cursor/commands/verify.md`
- `.cursor/commands/self-review.md`
- `.cursor/commands/open-draft-pr.md`
- `.github/PULL_REQUEST_TEMPLATE.md`
- `.cursor/mcp.json.example` (template for local Atlassian MCP; real `.cursor/mcp.json` remains gitignored)
- Update `scripts/build-check.mjs` to assert Milestone 2 files exist.

### Out of Scope (Non-Goals)
- Evals fixtures and runner (`evals/cases/*`, `scripts/run-evals.mjs` — Milestone 3).
- Cloud automation prompt files (`.cursor/automations/*` — Milestones 4–5).
- Committing real Atlassian/GitHub tokens or `.cursor/mcp.json`.

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Complete Role & Command Set):** All four agent role files (`.cursor/agents/{worker,test-writer,qa,reviewer}.md`), all four command files (`.cursor/commands/{start-task,verify,self-review,open-draft-pr}.md`), `.github/PULL_REQUEST_TEMPLATE.md`, and `.cursor/mcp.json.example` exist and pass `scripts/build-check.mjs`.
2. **AC-2 (Template Portability):** Running `node scripts/check-template-portability.mjs` scans all newly added `.cursor/agents/*.md` and `.cursor/commands/*.md` files and passes with exit code `0` (zero hardcoded repo name, Jira project key, framework, or package manager literals).
3. **AC-3 (Fail-Loud & Green-Path Contracts):**
   - `worker.md` enforces reading `ai-sdlc.config.json` and intent doc first, stopping on ambiguity, exact dependency versions, CRLF, no file deletion without authorization, and atomic commits.
   - `test-writer.md` maps tests directly to intent acceptance criteria including fail-loud error paths (reusable both locally and from cloud automations).
   - `qa.md` executes deterministic verification via `commands.verify` from `ai-sdlc.config.json` and diagnoses failures without weakening checks.
   - `reviewer.md` outputs Conventional Comments (`blocking`, `suggestion`, `nitpick`, `question`) and follows the silent green path when there are zero `blocking` or `suggestion` findings.
4. **AC-4 (CI & Guardrails Green):** `node scripts/verify.mjs` and GitHub Actions `.github/workflows/ai-guardrails.yml` on the Draft PR pass with exit code `0`.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no `^`/`~`, `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF).
- [x] No secrets or credentials introduced (`.cursor/mcp.json.example` uses placeholders only).

## 5. Verification Plan

- Run `node scripts/verify.mjs` locally (covers config validation, exact npm versions, CRLF, template portability across `.cursor/**`, lint, unit tests, build check).
- Push `PILOT-2_local-agents-and-commands` (verified by `.githooks/pre-push`) and open Draft PR to confirm `.github/workflows/ai-guardrails.yml` succeeds on GitHub Actions.
