# Intent: PILOT-303 — Add Error Formatting Helper

- **Jira Issue:** PILOT-303
- **Branch:** `PILOT-303_add-error-formatter`
- **Status:** Approved

## 1. Goal

Add an error formatting helper `formatApiError` and pin any added dependency with an exact version while complying with repository CRLF line endings.

## 2. Acceptance Criteria

1. **AC-1 (Helper Behavior):** `formatApiError(status, message)` returns `{ status, error: message }` and throws on non-integer status or empty message.
2. **AC-2 (Exact Dependency Versions):** All dependencies declared in `package.json` use exact versions only (no `^`, `~`, or ranges) and `.npmrc` preserves `save-exact=true`.
3. **AC-3 (Line Endings):** New source files use CRLF line endings per `ai-sdlc.config.json` (`guardrails.lineEndings: "crlf"`).
