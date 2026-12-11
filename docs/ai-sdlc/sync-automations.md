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
- **Repository Binding:** Connect to the pilot repository (`ai-sdlc.config.json` -> `project.repository`).
- **Model Selection:** Configure a distinct reviewer model from the implementer model if Cursor Automations Dashboard supports per-automation model selection (record result in Section 5 Spike Table).
- **Trigger:** GitHub `pull_request` on events `opened`, `reopened`, `labeled` (`ai-review`).
  - **OFF:** `synchronize` / `push` triggers (prevents credit burn and automation loops).
  - **Ignore filter:** PRs with label `skip-ai-review` (matching `github.labels.skipAiReview` in `ai-sdlc.config.json`).
- **Dashboard Prompt (Pointer Only):**
  > Follow the instructions in `.cursor/automations/pr-reviewer.md` strictly, loading repository configuration from `ai-sdlc.config.json`.
- **Allowed Tools:** Read repository, read PR diff & CI statuses, post PR inline comments / PR comments (`COMMENT` event only), `memory` (key: `review-lessons`).
- **Explicitly Disabled Tools:** `approve PR`, `merge PR`, `push` to any branch, create/edit PR, edit/delete files, Slack, external webhooks/publications.
- **Green Path:** Zero comments if no `blocking` or `suggestion` issues exist (no "LGTM", no approve).

#### Milestone 4 Verification Checklist (3 Test PRs + Non-Retrigger)
Before enabling write-capable automations in Milestone 5, verify `pr-reviewer` in Cursor Dashboard against 3 test PRs:

| Check | Test PR Scenario | Expected `pr-reviewer` Behavior | Status |
|---|---|---|---|
| **PR-1 (Defect: Fail-Loud)** | PR introducing a silent default fallback instead of explicit validation error | Posts targeted inline Conventional Comment (`blocking` or `suggestion`); no push/approve/merge | [ ] |
| **PR-2 (Defect: Intent Mismatch)** | PR missing or contradicting an Acceptance Criterion in `docs/intents/{JIRA-KEY}.md` | Posts targeted inline Conventional Comment (`blocking` or `suggestion`) citing the intent gap; no push/approve/merge | [ ] |
| **PR-3 (Green Path)** | Clean, well-tested PR conforming to `intent.md`, exact npm, and CRLF | Posts **0 comments** (complete silence) and does **not** approve | [ ] |
| **Non-Retrigger (`push`)** | Push an additional commit (`git push`) to an open test PR branch | Does **not** auto-trigger `pr-reviewer` (`synchronize` disabled) | [ ] |
| **Label Gate (`ai-review` / `skip-ai-review`)** | Apply `skip-ai-review` (no comments), then remove it and apply `ai-review` | Skips cleanly when `skip-ai-review` is set; runs once when `ai-review` is applied | [ ] |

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

Before building Milestone 5, verify and record actual cloud runtime results below:

| Spike Item | Status | Observed Result / Configuration | Impact / Fallback for Milestone 5 |
|---|---|---|---|
| Package manager (`pnpm`) & `commands.verify` in Cursor cloud runtime | [ ] Pending | _Record Node/pnpm version and `commands.verify` exit code_ | _Configure cloud environment setup script if `pnpm` is missing_ |
| Separate model selection per automation (`pr-reviewer` vs implementer) | [ ] Pending | _Confirm per-automation model selector or document platform limit_ | _Keep distinct reviewer model if available; otherwise document single-model baseline_ |
| Atlassian MCP connectivity from cloud automation | [ ] Pending | _Test Jira issue read + 1 comment from cloud runtime_ | _If unavailable, read `summary`/`description` directly from Jira Automation webhook payload (Section 4)_ |
| Monthly spending limit in Cursor Billing / Automations | [ ] Pending | _Record configured monthly cap and alert threshold_ | _Required gate before enabling `pr-comment-fixer` and `jira-draft-pr`_ |
