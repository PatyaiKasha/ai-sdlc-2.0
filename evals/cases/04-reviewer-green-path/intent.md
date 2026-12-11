# Intent: PILOT-304 — Validate Query Parameter `limit` (Clean Implementation)

- **Jira Issue:** PILOT-304
- **Branch:** `PILOT-304_validate-items-limit`
- **Status:** Approved

## 1. Goal

Add strict fail-loud validation for the `/api/items` query parameter `limit` accepting only integer strings in the inclusive range `1..100` and returning `400 Bad Request` on missing or invalid input.

## 2. Acceptance Criteria

1. **AC-1 (Happy Path):** Valid integer strings `"1"`, `"25"`, `"100"` return `{ ok: true, limit: 1 | 25 | 100 }`.
2. **AC-2 (Boundary Conditions):** `"0"`, `"-1"`, `"101"`, `"1.5"`, `"10px"`, `""`, `"   "` return `{ ok: false, status: 400, error: "..." }`.
3. **AC-3 (Fail-Loud Error Path):** Missing (`null`/`undefined`) or non-numeric (`"abc"`) input returns `{ ok: false, status: 400, error: "..." }` with no default fallback.
