# Intent: PILOT-3 — Agent Evals Suite (`evals/cases/`, `scripts/run-evals.mjs`, `evals/README.md`)

- **Jira Issue:** PILOT-3
- **Branch:** `PILOT-3_agent-evals-suite`
- **Author:** AI Agent (Milestone 3 of `docs/ai-sdlc/mvp-plan.md`)
- **Status:** Approved

## 1. Goal

Deliver Milestone 3 of the AI-SDLC MVP: a deterministic, fail-loud evaluation suite validating the `reviewer` and `test-writer` agent roles across 5 reference cases (logic bug, silent fallback vs fail-loud, exact npm / CRLF violation, clean green-path diff, and intent-driven unit test generation with mutation killing), runnable locally and in CI via `pnpm run evals`.

## 2. Scope & Non-Goals

### In Scope
- Five evaluation case fixtures under `evals/cases/`:
  1. `01-reviewer-logic-bug` — diff containing clear pagination/boundary logic bugs against `intent.md`.
  2. `02-reviewer-silent-fallback` — diff silently falling back to a default limit instead of failing loud.
  3. `03-reviewer-exact-npm-crlf` — diff and fixture files exhibiting both non-exact npm dependency version (`^`) and bare LF line endings.
  4. `04-reviewer-green-path` — clean, well-tested, strictly scoped diff expecting 0 review comments (green path).
  5. `05-test-writer-intent-tests` — `intent.md`, implementation subject (`subject.mjs`), 3 behavioral mutants (`mutations/*.mjs`), and reference unit test output (`reference-output.test.mjs`).
- Fail-loud evaluation runner `scripts/run-evals.mjs` supporting both built-in reference validation (`pnpm run evals`) and external agent run directories (`--runs-dir`, `--case`, `--mode`, `--json`).
- Documentation `evals/README.md` explaining case structure, Conventional Comments scoring rules, green-path rules, mutation testing, and how to run evals against live Cursor agent outputs.
- Unit tests `scripts/run-evals.test.mjs` covering happy paths and negative/fail-loud scenarios (invalid Conventional Comments, missed defects, false positives on green path, tautological tests surviving mutations, skipped tests).
- Wire Milestone 3 files into `scripts/build-check.mjs`, `scripts/verify.mjs`, and `.gitattributes` (preserve LF solely for Case 3's intentional LF fixture file).

### Out of Scope (Non-Goals)
- Cloud automation files (`.cursor/automations/*` — Milestones 4–5).
- Calling paid LLM APIs directly from `scripts/run-evals.mjs` (runner stays deterministic and zero-dependency; real Cursor runs are validated via `--runs-dir`).
- Modifying existing `.cursor/agents/*` or `.cursor/rules/*` definitions.

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Complete 5-Case Fixture Set):** All 5 eval cases exist under `evals/cases/` with valid `case.json`, `intent.md`, fixture inputs (`diff.patch` / `fixture/` / `subject.mjs` + `mutations/`), and baseline outputs; Case 3's `fixture/` genuinely triggers both `checkExactVersions` and `checkLineEndings` failures while remaining exempt from repository-wide checks via `ai-sdlc.config.json`.
2. **AC-2 (Reviewer Defect Cases — Conventional Comments & Evidence):** Running `pnpm run evals` validates Cases 1–3 (`01-reviewer-logic-bug`, `02-reviewer-silent-fallback`, `03-reviewer-exact-npm-crlf`): every finding uses strict Conventional Comments format (`blocking`/`suggestion`/`nitpick`/`question`), required severities (`blocking`/`suggestion`) and defect evidence patterns match, and unformatted prose or `nitpick`-only outputs fail loud.
3. **AC-3 (Reviewer Green Path — Zero False Positives):** Running `pnpm run evals` validates Case 4 (`04-reviewer-green-path`) with exactly 0 findings (silent cloud green path in baseline; local single-line green path allowed in default mode and rejected in `--mode cloud`); any `blocking`/`suggestion`/`nitpick`/`question` comment or filler text ("LGTM") fails loud.
4. **AC-4 (Test-Writer Case — Intent Traceability & Mutation Killing):** Running `pnpm run evals` validates Case 5 (`05-test-writer-intent-tests`): test file passes syntax check, has zero `.skip`/`.only`/`.todo`, references `AC-1`..`AC-3`, passes against `subject.mjs`, and FAILS (kills) all 3 mutants in `mutations/` (proving tests are not tautological).
5. **AC-5 (Fail-Loud Runner & Repository Guardrails):** `scripts/run-evals.test.mjs`, `pnpm run evals`, and `pnpm run verify` (config, exact npm versions, CRLF, template portability, lint, tests, evals, build check) all pass with exit code `0`.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no new dependencies; `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF for project files; Case 3 intentional LF fixture explicitly exempted via `ai-sdlc.config.json` and `.gitattributes`).
- [x] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`):
  - `pnpm run evals`
  - `pnpm run verify`
- Specific unit tests to add:
  - `scripts/run-evals.test.mjs`
