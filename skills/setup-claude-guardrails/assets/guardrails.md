# Guardrails

A PreToolUse hook, deny rules and usually a sandbox are active. After a denied or failed call, follow the hook's hint, don't retry as is; if stuck, tell the user what is missing.

- No `Glob`/`Grep` in some builds: use `find`/`ls`/`grep`. `Write` fails on an existing unread file: Read it first.
- The hook reads the whole command; a `/` or `~/` in a string counts as a path. Message text without `$` or backticks is skipped (`git commit -m '…'`, `gh … --title|--body`). Put other path-heavy text in a `Write` file. Write "dot-env" for the env file in any text.
- Never `cd`: use paths, `git -C <dir>`, `--prefix`/`--cwd`, `pnpm --filter <pkg>`. Edit with Edit/Write, never `sed -i`, `perl -i` or `awk` rewrites; they also work where Bash is read-only.
- Run programs by name from `PATH`, project tools as `node_modules/.bin/<tool>` or `pnpm --filter <pkg> exec <tool>`. Never `npx`. Temp files only in `$TMPDIR`.
- `git push|pull|fetch`, `gh`, `glab`, `open` leave the sandbox only alone in the call: no `cd`, `;`, pipe, redirection, heredoc, `$(...)` or other command, except others of the same kind joined with `&&`; no `git -C` before `push|pull|fetch`. Commit in one call, then `git push -u origin HEAD && gh pr create --title '…' --body '…'`; a body with backticks or `$` goes in a `Write` file passed with `--body-file`, by its real `/tmp/claude-<uid>/...` path.
- `.git/config` is read-only: `git switch [-c] <branch>` without `-t`, not `git checkout -B`.
- Package installs, and git steps that the sandbox leaves half done: ask the user for one `!` command. Exception, only if `$GUARDRAILS_PNPM_STORE` is set: in a linked worktree with a `pnpm-lock.yaml` and no `node_modules`, run this yourself, alone in the call, with every flag (timeout 10 min): `XDG_RUNTIME_DIR=$TMPDIR ELECTRON_SKIP_BINARY_DOWNLOAD=1 pnpm --dir <worktree> install --frozen-lockfile --store-dir "$GUARDRAILS_PNPM_STORE" --config.side-effects-cache-readonly=true`. If it fails, don't retry: ask for `! pnpm --dir <worktree> install`. Never for the main checkout, `add` or `update`.
- Stay in the project and its added directories. Never read or edit `.env*` (except `.example|.sample|.template|.dist`), `~/.claude.json` or `.credentials.json`, and don't dodge the check. An `ask` on settings or hook files is intentional: explain and wait.
- A guardrail that keeps costing steps: finish, then suggest improving it (`/setup-claude-guardrails`). Don't work around it.
