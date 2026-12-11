# Intent: PILOT-301 — Slice Paginated Items

- **Jira Issue:** PILOT-301
- **Branch:** `PILOT-301_slice-paginated-items`
- **Status:** Approved

## 1. Goal

Implement a pure helper `sliceItemsPage(items, { page, limit })` that returns a 1-indexed page slice of `items` with strict integer validation.

## 2. Acceptance Criteria

1. **AC-1 (Happy Path):** Given `items = [1, 2, 3, 4, 5]`, `page = 1`, `limit = 2`, returns `[1, 2]`; given `page = 2`, `limit = 2`, returns `[3, 4]`.
2. **AC-2 (Inclusive Boundaries):** `page` must be an integer `>= 1`, and `limit` must be an integer in the inclusive range `1..100` (so `limit = 1` and `limit = 100` are valid).
3. **AC-3 (Fail-Loud Error Path):** Non-integer or out-of-range `page`/`limit` throws a `RangeError` with an explicit message (no silent clamping or default fallback).
