# Command: /start-task

Start a task from Jira Cloud, formalize its intent document, and prepare a Plan Mode review before writing any code.

## Usage

`/start-task <JIRA-KEY>` (for example: `/start-task PROJ-123`)

## Steps

1. **Load Config (Fail-Loud):**
   - Read `ai-sdlc.config.json` and `AGENTS.md`.
   - If `ai-sdlc.config.json` is missing or invalid, stop immediately and report the exact error.
   - Verify the provided `<JIRA-KEY>` matches `jira.projectKey` and `git.branchPattern` prefix conventions.

2. **Fetch Task from Jira Cloud (Atlassian MCP):**
   - Use the configured **Atlassian MCP** tool to fetch the issue summary, description, labels, status, and acceptance criteria for `<JIRA-KEY>`.
   - If Atlassian MCP is not configured or returns an error, fail loud and ask the user to configure `.cursor/mcp.json` (from `.cursor/mcp.json.example`) or paste the exact issue description and acceptance criteria.

3. **Validate Acceptance Criteria (No Guessing):**
   - Check that every Acceptance Criterion is concrete, unambiguous, and testable (including fail-loud behavior for invalid/missing inputs).
   - Check whether the task requires file deletions or access to secrets.
   - If criteria are missing, vague, or contradictory: **stop immediately** and ask structured clarifying questions before creating a branch or writing code.

4. **Create Task Branch:**
   - Ensure the working tree is clean and up to date with `git.baseBranch`.
   - Create and switch to a new branch `{JIRA-KEY}_{short-description}` matching `git.branchPattern` (for example: `PROJ-123_validate-input-limit`).
   - Never commit or work directly on `git.baseBranch` or any branch in `git.protectedBranches`.

5. **Write Intent Document:**
   - Create `{guardrails.intentsDir}/{JIRA-KEY}.md` using `docs/intents/TEMPLATE.md`.
   - Populate Goal, In Scope / Non-Goals, numbered testable Acceptance Criteria (`AC-1`, `AC-2`, ...), Constraints & Safety Checks, and Verification Plan (referencing `commands.verify`).

6. **Enter Plan Mode & Wait for Human Approval:**
   - Present a concise implementation plan (files to change, fail-loud error handling, test cases mapped to each AC, atomic commit plan).
   - **Stop and wait for explicit human approval** before invoking `worker` (`.cursor/agents/worker.md`) and `test-writer` (`.cursor/agents/test-writer.md`).
