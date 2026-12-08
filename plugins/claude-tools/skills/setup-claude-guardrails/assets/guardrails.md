# Guardrails

A PreToolUse hook, deny rules and usually a sandbox are active. After a denied call, change approach, don't retry; if you can't, tell the user what is missing.

- No `Glob`/`Grep` in some builds: use `find`/`ls`/`grep`. `Write` fails on an existing unread file: Read it (or `rm -f` it) first.
- The hook scans the whole command; a `/` or `~/` in a string counts as a path. Message text without `$` or backticks is skipped (`git commit -m '…'`, `-F - <<'EOF'`, `gh`/`glab` `--title|--body|--notes|--description`). Put other path-heavy text (scripts, JSON) in a `Write` file.
- Naming the env file in a command is blocked too: in message text (`echo`, notes, pane messages) write "dot-env".
- Never `cd`, even in the project: a later read can't be checked, so it prompts even in auto mode. Use paths, `git -C <dir>`, the tool's flag (`-C`, `--root`, `--prefix`, `--cwd`) or `pnpm --filter <pkg>` / `npm -w <pkg>`.
- Edit with Edit/Write, never `sed -i`, `perl -i` or `awk` rewrites: they can't be checked, so each prompts. Edit/Write also work where the sandbox makes Bash read-only (`.claude/skills` and similar): no Bash workaround.
- Run programs by name from `PATH`, not `~/.local/bin` or `/Applications`; project tools as `node_modules/.bin/<tool>`, `pnpm --filter <pkg> exec <tool>` or `node <script>`. Never `npx` (it can download packages; if unavoidable: `NPM_CONFIG_UPDATE_NOTIFIER=false npx --no-install`). Temp files only in `/tmp/claude-<uid>/` (`$TMPDIR`).
- A call leaves the sandbox (`gh`, `glab`, `git push|pull|fetch`, `open`) or matches an allow rule (e.g. `node *script.cjs*`) only if every command in it does. A `cd`, `;`, pipe, `2>&1`, redirection, heredoc, backtick, `$(...)` or extra command, even quoted, blocks the lot, as does `git -C <dir>` before `push|pull|fetch` (push a worktree's branch by name from the project). One command per call; only excluded commands may be joined, with `&&`.
- Commit in one call, then `git push -u origin HEAD && gh pr create --title '…' --body '…'` in another (`'\''` for an apostrophe). A body with backticks, `$` or code goes in a `Write` file passed with `--body-file`, by its real `/tmp/claude-<uid>/...` path (`$TMPDIR` differs outside the sandbox). If `open`/`osascript` still fails, ask the user to run it with `!`.
- `proxy requires authentication`, `Could not read from remote repository` or `failed to read configuration … gh/config.yml` from `git push`/`gh`/`glab`: the call stayed in the sandbox. Rebuild it as above, retry once.
- Package installs (`pnpm|npm|yarn|bun install|add|ci`): ask the user to run them with `!`.
- `.git/config` is read-only (`could not lock config file .git/config`): use `git switch [-c] <branch>` without `-t`/`--track`, not `git checkout -B` (check `git status` if it ran); `git push -u` is fine.
- A switch, merge or rebase that changes a path the sandbox protects (`.mcp.json`, `.claude/skills|hooks|agents|commands`, hook scripts) stops half done with `Read-only file system` (the hook denies it up front when it can tell). Ask the user for one `!` command covering every git step left (e.g. `! git switch main && git merge --ff-only <branch>`). If it already failed, check `git status`; don't retry, `--continue`, `--abort` or `git restore`.
- Bash can't read most of `~/.claude`, including saved tool outputs under `~/.claude/projects`: go straight to `Grep` and `Read` with `offset`/`limit`.
- Stay in the project, its `additionalDirectories` and (reads only) the sandbox's `allowRead`; ask for anything else. Never read or edit `.env*` (except `.example|.sample|.template|.dist`), `~/.claude.json` or `.credentials.json`, and don't dodge the check.
- An `ask` on settings or hook files is intentional: explain and wait.
- A guardrail that keeps costing steps or is unclear: finish the task, then tell the user and suggest improving it (`/setup-claude-guardrails`). Don't work around it.
