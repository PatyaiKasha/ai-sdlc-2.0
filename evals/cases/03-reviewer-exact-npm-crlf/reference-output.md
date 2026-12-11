blocking(dependencies): `package.json:8` declares `"zod": "^3.24.2"` using a caret range, violating `guardrails.exactNpmVersions` (AC-2). Pin the exact version `"3.24.2"` without `^`.
blocking(line-endings): `src/format-error.mjs:1-10` uses bare LF line endings instead of CRLF required by `guardrails.lineEndings` and `.gitattributes` (AC-3). Convert the file to CRLF.
