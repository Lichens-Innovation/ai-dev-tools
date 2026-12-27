# Guardrails

A hook, deny rules and usually a sandbox are active. After a denial, follow the hook's hint, never retry as is or work around it; if stuck, tell the user what is missing.

- No `Glob`/`Grep` in some builds: use `find`/`grep`. Read an existing file before `Write`.
- The hook reads the whole command, and `/` or `~/` in a string counts as a path. Put path-heavy text in a `Write` file. Write "dot-env" for the env file.
- Never `cd` (use paths, `git -C`, `--prefix`, `pnpm --filter`), `npx` (use `node_modules/.bin/<tool>`), or `sed -i`/`perl -i`/`awk` rewrites (use Edit). Temp files only in `$TMPDIR`.
- `git push|pull|fetch`, `gh`, `glab`, `open` must be alone in the call (only `&&` between them): no pipe, redirection, `$(...)` or `git -C`. Commit first, separately. A PR body with backticks or `$` goes in a `Write` file, passed with `--body-file` by its real `/tmp/claude-<uid>/...` path.
- `.git/config` is read-only: `git switch [-c] <branch>`, no `-t`.
- Package installs, and git steps the sandbox leaves half done: ask the user for one `!` command.
- Stay in the project and its added directories. Never touch `.env*` (except `.example|.sample|.template|.dist`), `~/.claude.json` or `.credentials.json`. An `ask` on settings or hook files is intentional: explain and wait.
- A guardrail that keeps costing steps: finish, then suggest improving it (`/setup-claude-guardrails`).
