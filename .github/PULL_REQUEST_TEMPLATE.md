## Summary

- **Jira Issue:** {JIRA-KEY}
- **Intent Document:** `docs/intents/{JIRA-KEY}.md`
- **Summary of Changes:**
  - Describe the scoped change concisely.

## Acceptance Criteria Verification

| AC | Scenario | Automated Test / Verification | Status |
| --- | --- | --- | --- |
| AC-1 | Happy path | `path/to/test` | [ ] |
| AC-2 | Boundary condition | `path/to/test` | [ ] |
| AC-3 | Fail-loud error path | `path/to/test` | [ ] |

## Verification Output

- Command run (from `ai-sdlc.config.json` -> `commands.verify`):
  ```text
  Paste exact verify command and exit status (0)
  ```

## Guardrails & Safety Checklist

- [ ] Branch name matches `git.branchPattern` (`{JIRA-KEY}_{description}`)
- [ ] All commits are atomic and match `git.commitPattern` (`{JIRA-KEY} <Imperative summary>`)
- [ ] Exact dependency versions preserved (no `^`/`~`, `.npmrc` has `save-exact=true`)
- [ ] Line endings conform to `.gitattributes` (CRLF)
- [ ] No unauthorized file deletions (or human applied `allow-file-deletion` label)
- [ ] No secrets, tokens, or `.env` values committed
- [ ] Opened as **Draft PR**; human review, Ready for Review, approval, and merge required
