# Command: /verify

Run all deterministic repository guardrails and quality checks using the `qa` role.

## Steps

1. Follow `.cursor/agents/qa.md` strictly.
2. Read `ai-sdlc.config.json` and run `commands.verify` from the configuration.
3. Verify Git safety state:
   - Current branch matches `git.branchPattern` and is not in `git.protectedBranches`.
   - No unauthorized file deletions exist (`git status` / `git diff --diff-filter=D`).
   - No secrets or `.env` files are staged or untracked.
4. Report exact commands executed, exit codes, and any failures.
   - If any check fails, diagnose the root cause and fix it without weakening or skipping checks, then re-run `commands.verify` until it exits with code `0`.
   - Once all checks pass, report `READY FOR SELF-REVIEW` and suggest running `/self-review`.
