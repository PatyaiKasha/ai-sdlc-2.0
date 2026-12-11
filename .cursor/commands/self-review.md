# Command: /self-review

Run an independent local read-only code review before opening a Pull Request to catch defects early and save cloud automation credits.

## Steps

1. Follow `.cursor/agents/reviewer.md` strictly (strictly read-only — do not edit files, commit, or push during this command).
2. Read `ai-sdlc.config.json` and `AGENTS.md`.
3. Inspect:
   - The full diff between `git.baseBranch` and the current working tree / `HEAD`.
   - Commit subjects since `git.baseBranch` against `git.commitPattern`.
   - The task intent file at `{guardrails.intentsDir}/{JIRA-KEY}.md` (derived from the current branch name).
4. Evaluate against the `reviewer` checklist (intent conformance, logic bugs, fail-loud violations, test quality, security/safety, exact dependency versions, CRLF line endings, template portability).
5. Output findings strictly in **Conventional Comments** format:
   - `<label>(<scope>): <message>` (`blocking`, `suggestion`, `nitpick`, `question`).
   - **Green path:** If there are zero `blocking` and zero `suggestion` findings, output only:
     `Green path: no blocking or suggestion findings.`
6. If any `blocking` findings are reported, advise fixing them with `worker` / `test-writer` and re-running `/verify` before `/open-draft-pr`.
