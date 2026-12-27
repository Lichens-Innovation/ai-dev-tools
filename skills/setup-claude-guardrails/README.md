# setup-claude-guardrails

Installs personal (untracked) guardrails into a project's `.claude/`: permission deny rules, `blockReadsOutsideWorkingDirectories`, an optional OS sandbox for Bash, and a `PreToolUse` hook. Run with `/setup-claude-guardrails`. Not loaded into Claude's context: only `SKILL.md` (when invoked) and the rule are.

## Goal

Keep Claude away from sensitive data, on the user's computer and in the repository:

1. Don't read or edit anything outside the defined directories (the project, its worktrees, `additionalDirectories` and `~/.claude` minus its secrets). With the sandbox on, `sandbox.filesystem.allowRead` paths may also be read, and `allowWrite` ones written by sandboxed Bash, where the OS enforces it. So never put secrets (`~/.aws`, `~/.ssh`, `~/.config/gh`) in either list.
2. Don't read or edit env files and secrets inside them.

Everything else should stay easy. A guardrail that makes Claude take extra steps without protecting either goal is friction to remove, not safety. Judge every change against these two goals.

## Files

| File | Role |
| ---- | ---- |
| `SKILL.md` | Install workflow (read only when the skill runs) |
| `scripts/guardrails.mjs` | The hook, copied to `.claude/hooks/guardrails.mjs` |
| `assets/guardrails.md` | Rule copied to `.claude/rules/guardrails.md`; loads every session, so keep it short |
| `assets/guardrails-worktree-install.md` | Second rule, copied next to it only when worktree installs are on, so other projects don't pay for it |
| `scripts/suggest-allow-rules.mjs` | Reads the project's package.json scripts, justfile/Makefile targets, turbo tasks and `CLAUDE.md` commands and prints candidate `permissions.allow` rules for the read-only and verification ones; never writes |
| `scripts/test-guardrails.sh` | Regression tests (~100 cases, plus the allow-rule suggestions); run after every hook or suggester change, and against the previous hook to confirm new cases fail on it |

## Blocked

- **Outside scope:** file tools and Bash paths (absolute, `~`, `$HOME`, `..`, bare `cd`) outside the project, worktrees, `additionalDirectories`, temp dirs and `~/.claude`. With the sandbox, the OS also enforces it for every Bash command, and the hook also allows reads in `sandbox.filesystem.allowRead` and Bash writes in `allowWrite` (minus `denyRead`/`denyWrite`; Write/Edit there stay denied).
- **Env files:** `.env`, `.env.*`, `*.env` in any case, through wildcards, quote tricks, symlinks, `git show HEAD:.env` and Grep `glob` filters.
- **Claude Code secrets:** `.credentials.json` and `~/.claude.json` (OAuth tokens, MCP API keys).
- **Programs outside the system bin dirs** (`~/.local/bin/...`): run them by name from `PATH`.
- **Calls that can't leave the sandbox:** an excluded command (`gh`, `git push`, `open`) mixed with a backtick, `$(...)`, heredoc, pipe, redirection or other command. Denied up front, with the fix in the message, instead of failing later on the proxy.
- **File reads after a `cd`** (with `blockReadsOutsideWorkingDirectories`): `cd src; sed -n 1,9p a.ts`. Claude Code can't resolve that path ahead of time and asks the user even in auto mode, so the hook denies it and tells Claude to drop the `cd`. Same for `sed -i` / `perl -i` edits: the hook sends Claude to the Edit tool.
- **Branch changes the sandbox can't finish** (sandbox only): a `git switch|checkout|merge|rebase|cherry-pick|revert` whose diff touches `.claude/hooks|skills|agents|commands`, settings, `.mcp.json` or the scripts the project's hooks run. Claude Code won't let sandboxed Bash write those, so it would stop half done. Denied up front, asking for one `!` command for every git step left. Allowing the switch instead (an `excludedCommands` entry, or making those paths writable) would let Claude commit a weaker hook and check it out, so the `!` stays.
- **Ask, don't block:** edits to any checkout's `.claude/settings*.json`, the hook itself and `~/.claude/settings.json` (it can turn hooks off).
- **Fail closed:** malformed input or a hook error blocks the call.

## Allowed on purpose

- **`~/.claude`:** Claude Code's own config, plans and saved tool output. Its secrets stay blocked.
- **Claude's temp dir** (`/tmp/claude-<uid>`, the sandbox's `$TMPDIR`): added to `additionalDirectories`, so commands given a temp file don't make the user approve them under the read block.
- **`.env*.example|.sample|.template|.dist`:** named explicitly, not through a wildcard.
- **Message text:** commit messages and PR titles/bodies with no `$` or backticks (`git commit -m`, `git commit -F - <<'EOF'`, `gh`/`glab` `--title`/`--body`/`--notes`/`--description`). They only get stored, so paths and `.env` in them are words, not file access. File flags (`-F`, `--body-file`, `git commit -t`) are still checked.
- **Paths that can't exist:** `/api/users` in a grep pattern (top-level dir missing, and `/` not writable).
- **`process.env` / `import.meta.env`** in a pattern, unless a file by that name exists.
- **Node and package managers under the home folder** (sandbox only; nvm, fnm, volta, bun, `$PNPM_HOME`, Linuxbrew, Corepack's cache): their install roots in `sandbox.filesystem.allowRead`, `$PNPM_HOME` in `allowWrite`. The folders are looked up on each machine and shown to the user before they are written. Corepack's cache stays read-only: sandboxed code that could write it could replace the package manager the user runs outside, so a new pinned version needs `! corepack install`. pnpm's store lock goes under `XDG_RUNTIME_DIR` on Linux: the failure hint retries with it pointed at `$TMPDIR` (the `env` block can't set it: it is reset before each command). `pnpm_config_verify_deps_before_run=false` in the `env` block stops pnpm's pre-script install, which can only fail inside. Without them every `node`/`pnpm` call fails inside, which protects nothing. Installs still belong outside (`! pnpm install`), except the opt-in below.
- **Dependency installs in a linked worktree** (optional, sandbox and pnpm only): a session that opens worktrees for others had to hand each `pnpm install` to the user. The opt-in sets `GUARDRAILS_PNPM_STORE` in the `env` block and installs `guardrails-worktree-install.md`, which lets Claude run one exact command, inside the sandbox. No new grant: it uses the registry and store access the other options already give, and postinstall scripts stay confined, so both goals hold. The side-effects cache is read-only on purpose: otherwise the skipped Electron download is cached in the shared store as a finished build and breaks the user's own installs. Measurements: `SKILL.md` → Worktree installs.
- **The npm registry** (optional, sandbox only): `registry.npmjs.org` in `sandbox.network.allowedDomains`, no other host.
- **The sandbox's mount stubs** (Linux only): bubblewrap leaves an empty file at each protected path it blocks that didn't exist (`.bashrc`, `.mcp.json`, `.vscode`, `.claude/agents`, ...), and `git status` lists them. They're excluded in `.git/info/exclude`, with a trailing-slash re-include so a real directory of the same name still shows. Deleting them is pointless: the next sandboxed command recreates them.
- **Verification commands without a prompt** (optional): each parallel or spawned session asks separately, so the skill proposes `permissions.allow` rules for lint, typecheck, test and format-check commands and writes only the ones the user picks. Anything whose name or body installs, pushes, publishes, deploys, fixes/writes, deletes or watches is never proposed. The hook and sandbox still check these calls.
- **GUI app testing** (optional, sandbox and an `electron` dependency only, never on by default): Electron can't start inside the Bash sandbox (Chromium's own sandbox under bubblewrap on Linux; a refused Mach port check-in under Seatbelt on macOS), and `--no-sandbox` is not accepted. The launch command is the workspace's own `node_modules/.bin/electron`, not the root one. On Linux a single display socket can't be granted either (seccomp can't filter Unix sockets by path), and `allowAllUnixSockets` is never added for this. The only grant is the exact launch command in `sandbox.excludedCommands`, which then runs **with no sandbox at all**. To drive the window, a second, separate opt-in adds `sandbox.network.allowLocalBinding` (any sandboxed command can then reach every local port). The launch must be that command alone, in the background; the probe is a second call. The failure hint tells Claude not to retry with `--no-sandbox`.
- **Commits in a task worktree** (optional, sandbox only): the sandbox keeps `.git/worktrees` read-only, so a worker (e.g. Maestro's) can't commit or rebase in its own worktree. The opt-in grants Bash write on exact paths only: that worktree's admin dir, `.git/objects`, its own branch ref and reflog. `config.worktree`, `gitdir`, `commondir`, `.git/hooks`, `.git/config`, other branches and sibling worktrees stay blocked, so Claude still can't commit a weaker hook. Goal 1 holds (no secrets there); the residual risk is integrity, bounded by the exact names. Hook tests cover it.
- **Git hosting and `open` outside the sandbox** (optional): `gh`, `glab`, `git push|pull|fetch`, `open` use the Keychain, SSH agent and network. Risky subcommands (`gh api`, `gh auth`, `open -a`, ...) ask. A call leaves the sandbox only if every command in it is excluded: `git push && gh pr create --body '…'` works; a heredoc, pipe, redirection, `cd` or `$(...)` keeps it inside.

## Teaching Claude from mistakes

The rule is always in context and still gets missed, so repeated mistakes are fixed where they happen, in this order:

1. **Prevent:** the `PreToolUse` hook denies the known bad shape with the fix in the message (the model reads denial text closely).
2. **Explain after a failure:** the `PostToolUseFailure` hook matches known sandbox error text and adds the cause and fix as context. It also tells Claude it may suggest improving the guardrail if it keeps costing steps or is unclear: that is the feedback loop for this skill.
3. **Rule:** `assets/guardrails.md` carries the symptom (the error text), not only the do's and don'ts.

Examples: a lone `/` (regex, heredoc, closing tag) is denied with "write it to a file with Write" instead of the allowRead advice, and a `git switch|pull` that fails on `.mcp.json` gets a hint to check `git status` and have the user run it with `!`. The lone `/` is not exempted from the scope check: it is the real root, and only paths that can't exist (`/api/users`) are.

Add a new `FAILURE_HINTS` entry (and a case in `test-guardrails.sh`) when a mistake repeats.

## Turning it off in a container

When Claude Code runs in a container that is already the isolation (no host home, credentials or `~/.claude` mounted), the hook and the rule cost context and push Claude into needless `!` hand-offs. The container's launcher turns both off, with nothing to add per project or mount:

- **Hook:** `CLAUDE_GUARDRAILS=off` in the session's environment (`docker run -e`, image `ENV`, or `env` in the image's managed settings). Every call is allowed and no failure hints are sent. Claude can't set it mid-session: a Bash `export` doesn't reach the hook, and writes to settings files ask.
- **Rule:** `"claudeMdExcludes": ["**/.claude/rules/guardrails.md", "**/.claude/rules/guardrails-worktree-install.md"]` in the image's `/etc/claude-code/managed-settings.json`. Patterns match absolute paths, so this covers every project.

Deny rules in the project's settings still apply. Only set either switch where the container can't see the host's secrets: the guardrails are what keeps a host session out of them.

## Decided against (keep in mind for future reviews)

- **Re-injecting the whole rule on every denial or failure:** noise. The hint carries only the relevant fix.

- **Adding `~/.claude/projects` (or its `tool-results` dirs) to `sandbox.filesystem.allowRead` so Bash can read saved tool outputs:** that directory holds the transcripts of every project, which can contain pasted secrets (goal 1). The paths are per session and project, so a narrow grant can't be written up front either. The file tools read them fine: a failure hint (`Grep` to find lines when the build has it, `Read` with `offset`/`limit` to page) and the rule's symptom text save the wasted Bash attempt instead. This keeps out sandboxed Bash only, so one command can't sweep every transcript: the file tools can still open them, on purpose, because saved tool outputs live in the same directory.
- **Running worktree installs outside the sandbox** (`pnpm --dir * install` in `excludedCommands`): Claude can write the worktree's `package.json`, `.pnpmfile.cjs` and `pnpm-workspace.yaml`, so the install could run its code with the user's full access. `--ignore-scripts` covers only the first.
- **Commit, push and PR in one call:** `git commit` would run outside the sandbox, and so would the repo's git hooks (husky, lint-staged). Two calls is the floor.
- **Skipping the hook's Bash path checks when the sandbox is on:** the sandbox still lets Bash read `/etc`, `/usr` and `/var/folders`, which holds other apps' temp files.
- **Scanning less of env-file wildcards** (`grep ".env*"`): the shell expands them after the hook runs.
- **Dropping the "ask" on commands that mention settings files:** it protects the guardrails themselves.
- **Letting Write/Edit into `allowWrite` paths:** the OS only enforces `allowWrite` on Bash, and the skill puts tool dirs (`$PNPM_HOME`) there for the tools, not for Claude to edit.

## Known limits

Without the sandbox, the Bash checks are a heuristic on command text: `$(...)`, variables, `eval`, scripts and recursive greps get past them. Hooks don't apply to MCP tools. Directories added with `/add-dir` for one session only are invisible to the hook. See `SKILL.md` → Limitations.

An excluded command runs outside the sandbox, and the hook sees only its command text, not the files it reads. Keep each entry exact: `docker compose -f <file> *` would also allow `run -v /:/host`. Even an exact entry can be steered by such a file. The design-studio plugin's `/open-design-studio` passes `--env-file <vars file>`, and a `PROJECT_DIR` in that file decides what the container mounts. That command reads the file back and shows it before the call, and each call still prompts. An env-file-style name (`*.env`) for such a file is refused by the env block: give it another name (`.compose-vars`).
