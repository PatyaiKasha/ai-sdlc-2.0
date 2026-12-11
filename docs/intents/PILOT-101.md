# Intent: PILOT-101 — Validate `/api/items` `limit` Query Parameter

- **Jira Issue:** PILOT-101
- **Branch:** `PILOT-101_smoke-test-cloud-automations`
- **Author:** AI Agent (Cloud Automation Smoke Test)
- **Status:** Approved

## 1. Goal

Parse and validate the `limit` query parameter for `/api/items` as a strict integer between `1` and `100` inclusive, failing loud on missing, empty, non-integer, or out-of-range values without any silent default fallback.

## 2. Scope & Non-Goals

### In Scope
- `scripts/smoke-limit-parser.mjs` — `parseItemsLimit(rawLimit)` validation helper.
- Automated unit tests verifying `AC-1`, `AC-2`, and `AC-3`.

### Out of Scope (Non-Goals)
- Modifying existing repository guardrail scripts or cloud automation instructions.
- Merging this temporary cloud-automation smoke-test PR into `main`.

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Happy Path):** Given a valid integer `limit` between `1` and `100` inclusive (e.g. `'1'`, `'25'`, `'100'`), `parseItemsLimit(rawLimit)` returns the parsed integer (`1`, `25`, `100`).
2. **AC-2 (Boundary & Integer Validation):** Given out-of-range (`'0'`, `'-5'`, `'101'`) or non-integer/malformed values (`'1.5'`, `'abc'`, `NaN`), `parseItemsLimit(rawLimit)` throws an explicit `RangeError` or `TypeError` (HTTP `400 Bad Request` equivalent) and never accepts fractional numbers.
3. **AC-3 (Fail-Loud Error Path — No Silent Fallback):** Given missing or empty input (`undefined`, `null`, `''`, or whitespace-only string), `parseItemsLimit(rawLimit)` throws an explicit error and NEVER silently falls back to a default limit.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no new dependencies; `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF).
- [x] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`):
  - `pnpm run verify`
- Specific unit tests to add:
  - Unit tests covering `AC-1`, `AC-2`, and `AC-3` for `parseItemsLimit`.
