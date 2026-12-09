---
paths:
  - "apps/help-server/**/*.{ts,tsx}"
  - "apps/design-studio/**/*.{ts,tsx}"
  - "**/*.md"
---

# Auto lint and format

A hook runs `prettier` and `eslint` on `*.ts`/`*.tsx` in `apps/help-server` and `apps/design-studio`, and `prettier` on `*.md`, after each Write/Edit and fixes style: don't run them on those files. Run them yourself on files changed through Bash and on other types (`.js`, `.mjs`, `.json`, `.yml`), and `pnpm lint`, `pnpm typecheck`, `pnpm test` before finishing.
