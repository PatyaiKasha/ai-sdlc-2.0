# Command: /open-draft-pr

Push the verified feature branch and open a Draft Pull Request on GitHub without crossing any human-only gate.

## Hard Safety Boundaries

- **Draft only:** Always open the PR as a **Draft PR** (`--draft`).
- **Human-only actions:** NEVER mark the PR Ready for Review, approve the PR, enable auto-merge, or merge the PR.
- **No protected pushes / no force-push:** Never push to `git.baseBranch` or `git.protectedBranches`; never use `--force`.

## Steps

1. **Load Config (Fail-Loud):**
   - Read `ai-sdlc.config.json` and `AGENTS.md`.
   - Derive `{JIRA-KEY}` from the current branch name.

2. **Pre-Flight Guardrail Checks (Stop on Any Failure):**
   - Confirm current branch matches `git.branchPattern` and is NOT in `git.protectedBranches`.
   - Confirm working tree has no unintended uncommitted changes or secrets.
   - Confirm every commit since `git.baseBranch` matches `git.commitPattern`.
   - If `guardrails.requireIntentDoc` is `true`, confirm `{guardrails.intentsDir}/{JIRA-KEY}.md` exists and is committed.
   - Check `git diff --diff-filter=D --name-only <baseBranch>...HEAD`. If any files are deleted, stop and confirm explicit human authorization (human must apply `github.labels.allowFileDeletion` on the PR).
   - Run `commands.verify` from `ai-sdlc.config.json` and confirm exit code `0`.

3. **Push Feature Branch:**
   - Push only the current feature branch: `git push -u origin <current-branch>`.

4. **Create Draft Pull Request:**
   - Prepare the PR description strictly following `.github/PULL_REQUEST_TEMPLATE.md`, filling in:
     - Jira key (`{JIRA-KEY}`)
     - Link to `{guardrails.intentsDir}/{JIRA-KEY}.md`
     - Summary of changes and Acceptance Criteria verification
     - Exact result of `commands.verify`
   - Run `gh pr create --draft --base <git.baseBranch> --head <current-branch> --title "{JIRA-KEY} <Concise summary>" --body "<body from template>"`.

5. **Report Handoff:**
   - Return the Draft PR URL, branch name, commit SHAs, and `commands.verify` summary.
   - Remind the human that CI guardrails and cloud review will run on the Draft PR, and only a human may mark it Ready for Review, approve, and merge.
