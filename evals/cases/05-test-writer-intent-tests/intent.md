# Intent: PILOT-305 — Unit Tests for Query Parameter `limit` Validation

- **Jira Issue:** PILOT-305
- **Branch:** `PILOT-305_test-items-limit`
- **Status:** Approved

## 1. Goal

Write automated `node:test` unit tests for `parseItemsLimit(rawLimit)` exported from `./subject.mjs` covering happy paths, boundaries, and fail-loud error handling without tautological assertions.

## 2. Acceptance Criteria

1. **AC-1 (Happy Path):** Given valid integer strings `"1"`, `"25"`, `"100"`, `parseItemsLimit` returns `{ ok: true, limit: 1 }`, `{ ok: true, limit: 25 }`, and `{ ok: true, limit: 100 }`.
2. **AC-2 (Boundary Conditions):** Given `"0"`, `"-5"`, `"101"`, `"1.5"`, `"20px"`, `""`, or `"   "`, `parseItemsLimit` returns `{ ok: false, status: 400, error: <non-empty string> }`.
3. **AC-3 (Fail-Loud Error Path):** Given missing (`undefined`, `null`) or non-numeric (`"abc"`) input, `parseItemsLimit` returns `{ ok: false, status: 400, error: <non-empty string> }` and NEVER falls back to a default `limit`.
