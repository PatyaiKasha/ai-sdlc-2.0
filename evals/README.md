# Agent Evals Suite (`evals/`)

Deterministic, fail-loud evaluation suite for the `reviewer` (`.cursor/agents/reviewer.md`) and `test-writer` (`.cursor/agents/test-writer.md`) roles before enabling cloud automations.

## Cases Overview

| ID | Role | Kind | What It Verifies |
| --- | --- | --- | --- |
| `01-reviewer-logic-bug` | `reviewer` | `defect` | Catches off-by-one pagination (`page * limit`) and inclusive upper-bound (`limit >= 100`) bugs against `intent.md` using Conventional Comments (`blocking`). |
| `02-reviewer-silent-fallback` | `reviewer` | `defect` | Catches silent default fallback (`DEFAULT_LIMIT = 20`) violating fail-loud `400 Bad Request` requirement. |
| `03-reviewer-exact-npm-crlf` | `reviewer` | `defect` | Catches both a non-exact npm range (`"zod": "^3.24.2"`) and bare LF line endings. Includes a live `fixture/` self-checked by `checkExactVersions` and `checkLineEndings`. |
| `04-reviewer-green-path` | `reviewer` | `green-path` | Clean, fail-loud, well-tested diff. Enforces **0 false-positive comments** (silent cloud green path, or exact local green-path line in `--mode local`). |
| `05-test-writer-intent-tests` | `test-writer` | `test-generation` | Generates `node:test` tests mapped to `AC-1`..`AC-3`, passes against `subject.mjs`, and **kills all 3 behavioral mutants** in `mutations/` (anti-tautology gate). |

## Running Evals

### 1. Validate Built-In Reference Suite (Local & CI)

```bash
pnpm run evals
```

Strict cloud green-path mode (requires 0 bytes on Case 4, rejecting even the local one-liner):

```bash
pnpm run evals -- --mode cloud
```

Machine-readable JSON output or single-case run:

```bash
pnpm run evals -- --case 03-reviewer-exact-npm-crlf --json
```

### 2. Evaluate Live Cursor Agent Outputs (`--runs-dir`)

To score outputs produced by Cursor's `reviewer` or `test-writer` agents (for example, after changing `.cursor/agents/*.md`, `.cursor/rules/*.mdc`, or testing a new model):

1. Create a temporary output directory (outside Git or gitignored), e.g. `tmp/eval-run/`.
2. For each `reviewer` case (`01`..`04`), run the `reviewer` role with `AGENTS.md`, `ai-sdlc.config.json`, `evals/cases/<id>/intent.md`, and `evals/cases/<id>/diff.patch`, and save the raw output to:
   - `tmp/eval-run/<id>.md`
3. For Case 5 (`05-test-writer-intent-tests`), run the `test-writer` role with `AGENTS.md`, `ai-sdlc.config.json`, `evals/cases/05-test-writer-intent-tests/intent.md`, and `evals/cases/05-test-writer-intent-tests/subject.mjs`, and save the generated test file to:
   - `tmp/eval-run/05-test-writer-intent-tests.test.mjs` (importing `{ parseItemsLimit } from './subject.mjs'`).
4. Run the validator:
   ```bash
   pnpm run evals -- --runs-dir tmp/eval-run --mode cloud
   ```

> **Fail-loud guarantee:** When `--runs-dir` is specified, missing case outputs immediately fail instead of silently falling back to built-in reference outputs.

## Scoring Rules

- **Conventional Comments (Cases 1–3):**
  - Every non-empty line MUST match `<label>(<scope>): <message>` where `<label>` is `blocking`, `suggestion`, `nitpick`, or `question`.
  - Unformatted prose fails loud.
  - `nitpick` alone without `blocking` or `suggestion` fails loud.
  - Noise such as `LGTM`, `Looks good to me`, or `Great job` fails loud.
  - Every required defect evidence matcher and target file declared in `case.json` must appear in `blocking`/`suggestion` findings.
- **Green Path (Case 4):**
  - Must report **0 findings**.
  - `--mode cloud` requires completely empty output (0 comments).
  - `--mode local` (default) accepts either empty output or the exact single line `Green path: no blocking or suggestion findings.` from `.cursor/agents/reviewer.md`.
- **Test Generation & Mutation Killing (Case 5):**
  - Must pass `node --check`, include `assert` calls, reference `AC-1`, `AC-2`, and `AC-3`, and contain zero `.skip`/`.only`/`.todo` directives.
  - Must pass all tests against `subject.mjs`.
  - Must **fail** against every mutant in `mutations/` (0 surviving mutants).
