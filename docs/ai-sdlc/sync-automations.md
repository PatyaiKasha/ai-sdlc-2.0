# Sync & Setup Guide: GitHub, Cursor Automations, and Jira Cloud

This document is the operational checklist for configuring external systems that cannot be deployed purely via Git files.

> **Versioning Principle:** Never maintain full agent prompts inside the Cursor Automations Dashboard UI. Store all prompts in `.cursor/automations/*.md` inside Git and put only a short pointer prompt in the dashboard.

---

## 1. GitHub Repository Setup (Milestone 1)

### 1.1 CODEOWNERS
1. Update `.github/CODEOWNERS` and `ai-sdlc.config.json` (`github.codeowners`) with real GitHub handles/teams (replace `@tech-lead`).
2. Update `ai-sdlc.config.json` (`project.name`, `project.repository`, `jira.projectKey`, `commands.*`) for the target repository.

### 1.2 Repository Labels
Create the following labels in GitHub (`Settings -> Labels`) matching `ai-sdlc.config.json`:
- `ai-review` — manually trigger `pr-reviewer` on an existing PR
- `skip-ai-review` — skip `pr-reviewer` for a PR
- `allow-file-deletion` — explicit human authorization allowing a PR to delete files

### 1.3 Repository Settings
In `Settings -> General -> Pull Requests`:
- **Disable** `Allow auto-merge`
- Enable `Automatically delete head branches` (optional, recommended)

### 1.4 Repository Ruleset on `main`
Create a Branch Ruleset in `Settings -> Rules -> Rulesets -> New branch ruleset`:
- **Ruleset Name:** `Protect main (AI-SDLC)`
- **Enforcement status:** `Active`
- **Target branches:** Default branch (`main`) — also add `master` and `release/*` if used
- **Rules to enable:**
  - [x] **Restrict deletions** (block deleting protected branches)
  - [x] **Block force pushes**
  - [x] **Require a pull request before merging**
    - Required approvals: `1`
    - [x] Dismiss stale pull request approvals when new commits are pushed
    - [x] Require review from Code Owners (`.github/CODEOWNERS`)
    - [x] Require conversation resolution before merging
  - [x] **Require status checks to pass**
    - [x] Require branches to be up to date before merging
    - Required check: `AI-SDLC Guardrails` (job name from `.github/workflows/ai-guardrails.yml`)
- **Bypass list:** Do NOT add any bot/automation accounts.

---

## 2. Local Developer Setup (Milestones 1–2)

1. Enable repository Git hooks:
   ```bash
   git config core.hooksPath .githooks
   ```
   (or run `pnpm run hooks:install`)
2. Verify local guardrails pass:
   ```bash
   pnpm run verify
   ```
3. Configure local **Atlassian MCP** in Cursor so `/start-task` can read Jira Cloud issues: copy `.cursor/mcp.json.example` to `.cursor/mcp.json` (already listed in `.gitignore` — never commit tokens or local MCP configs to Git) and complete Atlassian OAuth sign-in in Cursor MCP settings.

---

## 3. Cursor Automations Dashboard Sync (Milestones 4–5)

### Global Guardrails in Cursor Dashboard
- Set a **hard monthly spending limit** in Cursor Billing / Automations settings before enabling any automation.
- Keep prompt fields in the dashboard minimal (pointer only). All edits to behavior go through Git PRs to `.cursor/automations/*.md`.

### Automation 1: `pr-reviewer` (Milestone 4 — starts first, comment-only)
- **Trigger:** GitHub `pull_request` on events `opened`, `reopened`, `labeled` (`ai-review`).
  - **OFF:** `synchronize` / `push` triggers.
  - **Ignore filter:** PRs with label `skip-ai-review`.
- **Dashboard Prompt:**
  > Follow the instructions in `.cursor/automations/pr-reviewer.md` strictly, loading repository configuration from `ai-sdlc.config.json`.
- **Allowed Tools:** Read repository, read PR diff & CI statuses, post PR inline comments / PR comments, `memory` (key: `review-lessons`).
- **Explicitly Disabled Tools:** `approve PR`, `merge PR`, `push` to any branch, create PR, edit/delete files, Slack, external webhooks/publications.
- **Green Path:** Zero comments if no `blocking` or `suggestion` issues exist.

### Automation 2: `pr-comment-fixer` (Milestone 5 — branch-scoped edits)
- **Rollout Gate:** Enable only after `pr-reviewer` is stable. Run first test on 1 PR in comment-only plan mode before enabling branch push.
- **Trigger:** GitHub `pull_request_review_comment` (`created`) and `issue_comment` (`created` on PRs) where:
  - Comment starts with `/fix`
  - Author is a repository member (ignore bots / self)
  - PR head branch is NOT a protected branch
- **Dashboard Prompt:**
  > Follow the instructions in `.cursor/automations/pr-comment-fixer.md` strictly, loading repository configuration from `ai-sdlc.config.json`.
- **Allowed Tools:** Read/edit files, run `commands.verify` from `ai-sdlc.config.json`, `git commit` and `git push` strictly to the existing PR head branch, reply to PR comment.
- **Explicitly Disabled Tools:** `approve PR`, `merge PR`, `push` to protected branches, `force-push`, create/delete branches, mark PR Ready for Review, Slack, external publications.

### Automation 3: `jira-draft-pr` (Milestone 5 — Jira Cloud -> Draft PR)
- **Trigger:** Incoming Webhook from Jira Cloud Automation (authenticate using shared secret stored in Cursor Secrets & Jira Automation).
- **Dashboard Prompt:**
  > Follow the instructions in `.cursor/automations/jira-draft-pr.md` strictly, loading repository configuration from `ai-sdlc.config.json`.
- **Allowed Tools:** Read/edit files, run `commands.verify`, create new branch matching `git.branchPattern`, `git commit` and `git push` to that new branch only, open **Draft PR**, Atlassian MCP (read issue + add 1 comment with Draft PR URL).
- **Explicitly Disabled Tools:** `approve PR`, `merge PR`, `push` to protected branches, `force-push`, convert Draft -> Ready, delete files, transition Jira issue status, Slack, external publications.

---

## 4. Jira Cloud Integration (Milestone 5)

1. **GitHub for Jira (Marketplace app):**
   - Install **GitHub for Jira** in Jira Cloud and connect the GitHub organization/repository.
   - Configure workflow rule to auto-transition issues to `Done` when a linked PR (key in branch/title/commits) is merged to `main` by a human.
2. **Jira Cloud Automation Rule (Incoming Trigger):**
   - **When:** Issue transitioned to `Ready for AI` (must match `jira.readyStatus` in `ai-sdlc.config.json`).
   - **If:** Labels contains `ai-sdlc` (must match `jira.triggerLabel`).
   - **Then:** Send Web Request (`POST`) to the Cursor Automation `jira-draft-pr` webhook URL with header/secret stored securely in Jira Automation.
   - **Payload JSON:**
     ```json
     {
       "issueKey": "{{issue.key}}",
       "summary": "{{issue.summary}}",
       "description": "{{issue.description.jsonEncode}}",
       "labels": {{issue.labels.asJsonStringArray}}
     }
     ```
     *(Including `summary` and `description` in the payload also serves as the documented fallback if cloud Atlassian MCP is unavailable during the Milestone 4 technical spike.)*

---

## 5. Cloud Environment Spike Checklist (Start of Milestone 4)

Before building Milestone 5, verify and record results below:
- [ ] Package manager version (`pnpm`) and `commands.verify` work cleanly in Cursor cloud runtime.
- [ ] Separate model selection per automation (e.g. reviewer on distinct model) confirmed or limitation documented.
- [ ] Atlassian MCP connectivity from cloud automation verified (or webhook payload fallback activated).
- [ ] Monthly spending limit active and verified.
