# AI-SDLC 2.0 Template

Universal AI-SDLC repository template for Cursor and Cursor Automations, configured through `ai-sdlc.config.json`.

## Quick Start

1. Enable repository Git hooks:
   ```bash
   git config core.hooksPath .githooks
   ```
2. Run all verification guardrails:
   ```bash
   pnpm run verify
   ```

## Key Files

- `ai-sdlc.config.json` & `ai-sdlc.config.schema.json` — single source of truth for stack, Git conventions, Jira, GitHub labels, and verification commands.
- `AGENTS.md` & `.cursor/rules/*.mdc` — universal instructions for local and cloud AI agents.
- `.githooks/` & `.github/workflows/ai-guardrails.yml` — local and CI enforcement of branch/commit format, exact dependency versions, CRLF line endings, template portability, and file deletion protection.
- `docs/intents/TEMPLATE.md` — intent document template for tasks.
- `docs/ai-sdlc/mvp-plan.md` & `docs/ai-sdlc/sync-automations.md` — MVP roadmap and external setup checklist.
