# Auto lint and format

A hook runs `prettier` and `eslint` after every Write/Edit/MultiEdit on `*.ts`/`*.tsx` in `apps/help-server` and `apps/design-studio`, and `prettier` on `*.md`, and fixes style in place. Don't run them on those files: no hook message means the file is clean.

Not covered, run them yourself: files changed through Bash, other file types (`.js`, `.mjs`, `.json`, `.yml`), whole-project checks (`pnpm lint`, `pnpm typecheck`, `pnpm test` before finishing).
