# Intent: PILOT-302 — Fail-Loud Query Limit Parser

- **Jira Issue:** PILOT-302
- **Branch:** `PILOT-302_validate-limit-query`
- **Status:** Approved

## 1. Goal

Validate the `limit` query parameter on `/api/items` as an integer in `1..100` and fail loud with HTTP `400 Bad Request` on missing or invalid values without any default fallback.

## 2. Acceptance Criteria

1. **AC-1 (Happy Path):** Valid integer strings `"1"`..`"100"` return `{ ok: true, limit: <number> }`.
2. **AC-2 (Boundary Conditions):** Values `< 1`, `> 100`, non-integers (`"1.5"`), or trailing characters (`"20px"`) return `{ ok: false, status: 400, error: "..." }`.
3. **AC-3 (Fail-Loud Error Path):** Missing (`null`/`undefined`) or malformed `limit` MUST return `{ ok: false, status: 400, error: "..." }` and NEVER silently fall back to a default limit such as `20`.
