# Intent: PILOT-6 — Post `pr-comment-fixer` PR Reply Before `git push`

- **Jira Issue:** PILOT-6
- **Branch:** `PILOT-6_fix-pr-comment-fixer-reply-order`
- **Author:** AI Agent
- **Status:** Approved

## 1. Goal

Ensure `pr-comment-fixer` reliably publishes its fix summary comment to GitHub Pull Requests without being rejected by Cursor's `post_review_comment_on_pr` head-commit check (`"PR head has moved past the commit the review/thread trigger authorized"`), by running `git push --dry-run` and publishing the reply comment **before** executing `git push` (with a `gh pr comment` fallback for already-outdated diff threads).

## 2. Scope & Non-Goals

### In Scope
- `.cursor/automations/pr-comment-fixer.md` — reorder Section 6 final delivery steps (`commands.verify` -> local atomic `git commit` + capture SHA -> `git push --dry-run` -> publish PR reply **before** `git push` -> `git push`, plus `gh pr comment` fallback if the triggering diff thread was already outdated).
- `docs/ai-sdlc/sync-automations.md` — document the reply-authorization constraint and recommend posting follow-up `/fix` commands on current-HEAD diff lines or top-level PR comments rather than `Outdated` diff threads.
- `scripts/guardrails.test.mjs` — assert the `git push --dry-run` and reply-before-push contract in `.cursor/automations/pr-comment-fixer.md`.

### Out of Scope (Non-Goals)
- Modifying `.cursor/automations/pr-reviewer.md`, `.cursor/automations/jira-draft-pr.md`, or `.cursor/agents/*`.
- Extracting or scraping git credentials to bypass platform authorization checks.

## 3. Acceptance Criteria (Testable Scenarios)

1. **AC-1 (Reply-Before-Push Order & Dry-Run Gate):** `.cursor/automations/pr-comment-fixer.md` instructs the agent to pass `commands.verify` (exit `0`), create the local atomic commit and capture its SHA, run `git push --dry-run origin <pr-head-branch>`, publish the reply comment **before** executing `git push`, and only then run `git push origin <pr-head-branch>`.
2. **AC-2 (Outdated Thread Fallback & Operational Runbook Note):** `.cursor/automations/pr-comment-fixer.md` defines a fallback to `gh pr comment` when `post_review_comment_on_pr` rejects an already-outdated inline diff thread, and `docs/ai-sdlc/sync-automations.md` documents posting follow-up `/fix` commands on current-HEAD diff lines or top-level PR comments.
3. **AC-3 (Portability & Guardrails Verification):** `scripts/guardrails.test.mjs` asserts the `git push --dry-run` and `BEFORE \`git push\`` contract in `.cursor/automations/pr-comment-fixer.md`, template portability exits `0` with zero forbidden literals, and `node scripts/verify.mjs` exits `0`.

## 4. Constraints & Safety Checks

- [x] No direct push to protected branches (`ai-sdlc.config.json` -> `git.protectedBranches`).
- [x] No file deletions required.
- [x] Exact dependency versions preserved (no new dependencies; `.npmrc` has `save-exact=true`).
- [x] Line endings comply with `.gitattributes` (CRLF).
- [x] No secrets or credentials introduced.

## 5. Verification Plan

- Commands to run (from `ai-sdlc.config.json`):
  - `node scripts/verify.mjs` (underlying script of `commands.verify`)
- Specific unit tests to update:
  - `scripts/guardrails.test.mjs`
