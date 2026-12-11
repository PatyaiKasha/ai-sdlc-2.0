# Intent: {JIRA-KEY} — {Short Title}

- **Jira Issue:** {JIRA-KEY}
- **Branch:** `{JIRA-KEY}_{short-description}`
- **Author:** {human or agent}
- **Status:** Draft | Approved | Implemented

## 1. Goal

Describe the concrete user or system outcome this change delivers in 1–3 sentences.

## 2. Scope & Non-Goals

### In Scope
- Item 1
- Item 2

### Out of Scope (Non-Goals)
- Explicitly list what will NOT be changed to prevent scope creep.

## 3. Acceptance Criteria (Testable Scenarios)

Each scenario must be directly verifiable by automated tests or deterministic checks:

1. **AC-1 (Happy Path):** Given ..., when ..., then ...
2. **AC-2 (Boundary Condition):** Given ..., when ..., then ...
3. **AC-3 (Fail-Loud Error Path):** Given missing or invalid input ..., when ..., then return/throw explicit error without silent fallback.

## 4. Constraints & Safety Checks

- [ ] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [ ] No file deletions required (or explicit human approval + `allow-file-deletion` label documented).
- [ ] Exact dependency versions preserved (no `^`/`~`, `.npmrc` has `save-exact=true`).
- [ ] Line endings comply with `.gitattributes` (CRLF).
- [ ] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`): `commands.verify`
- Specific unit/integration tests to add or update:
  - `path/to/test-file`
