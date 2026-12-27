# claude-tools

General-purpose tools and skills for Claude Code — a place for utilities that don't
belong to a specific stack (CI, React, etc.) but are broadly useful across projects.

## What's inside

- **claude-tools-manager** — sets up a project with the setups below: detects which are
  missing, outdated or worth re-running (installed scripts compared with the plugin's, plus the
  version each setup records in `.claude/claude-tools.json`), runs the chosen ones in order
  (claude-light, auto-lint-format, just-usage, communication-rules, guardrails last;
  auto-lint-format and just-usage can be installed committed or ignored/personal), then suggests other
  `lichens-ai-dev-tools` plugins that match the project's dependencies, with the `!` commands to
  install them.
- **claude-light** — applies a lightweight local Claude Code configuration
  (`.claude/settings.local.json`) that disables connectors, workflows, bundled skills,
  artifacts, and a set of noisy/expensive tools, and optionally enables auto-compact at a
  chosen level (default 200k). It can also drop the git and attribution text
  sent at session start, and measure what a session start costs.
  Re-runnable: it lists every global plugin, skill, agent, MCP
  server and marketplace and offers to disable more of them for the project.
- **setup-claude-guardrails** — installs native permission rules, an optional Bash sandbox, and a
  `PreToolUse` hook in the project's `.claude/` and its git worktrees (personal, untracked by git) that keep Claude
  inside a scoped directory (the project, or a parent like `~/Documents/gits`) and block access
  to `.env` files (except `.env*.example`). It also installs `.claude/rules/guardrails.md`, a rule
  telling Claude which tools to avoid and how to phrase commands so the hook doesn't reject them.
  It also proposes `permissions.allow` rules for the project's lint, typecheck and test commands
  (package.json, justfile, Makefile, turbo, `CLAUDE.md`), so parallel sessions stop prompting for
  them; you pick which ones are written.
- **setup-claude-just-usage** — reads the repository's justfiles and, for each level that has one
  (root, `apps/frontend`, `packages/ui`, ...), writes `.claude/rules/use-just-commands.md` listing the
  recipes and telling Claude to always use them, plus a per-level hook config. One shared `PreToolUse`
  hook denies the non-just equivalents (`uv`, `docker`, `pnpm test`, ...) with a message naming the recipe.
- **setup-claude-auto-lint-format** — detects the project's linters and formatters (ruff, eslint, prettier,
  biome, ...) and installs a `PostToolUse` hook that runs them on every file Claude or its subagents write
  or edit. Silent when the file is clean; only lint/format problems are sent back to Claude to fix.
  Optionally adds a rule so Claude doesn't run those tools itself.
- **setup-communication-rules** — installs a short rule (under 600 bytes) that makes Claude reply in
  plain language (ISO 24495-1:2023): answer first, simple and short, with an example when useful.
  For all your projects, for you in this project, or for the whole team.
- **fix-cve** — works through the weekly dependency report issue of a pnpm repo (security PRs the
  Claude CVE gate rejected, Renovate PRs waiting for you, pnpm overrides to remove, `pnpm audit`
  findings): fixes the easy items, recommends a decision for each of the others in one table
  (merging or closing a Renovate PR only once you approve its row), and records the ones you
  ignore, with a reason and an expiry date, in `.github/dependency-report-ignore.yml`. It also takes
  a pasted list of secret scan findings, tells test fixtures from live secrets, and records the
  false positives in `.lichens.yaml`.
- **setup-dependency-automation** — audits a pnpm repo of the Lichens-Innovation org and opts it in to
  the Claude CVE gate, the weekly dependency report and the `automerge-routine` Renovate preset: a
  workflows PR first, then, once it is merged and the `CLAUDE_CODE_OAUTH_TOKEN` secret is set, a
  presets PR. It flags copies that drifted from their renovate-runner source.
- **super-help** — general-purpose Q&A skill for the Claude Code AI Dev Tools ecosystem
  (plugins, skills, subagents, hooks, marketplaces, rules, MCP, memory, CLI commands).
- **`/help-server` command** — starts (or opens) the AI Dev Tools help server dashboard
  via Docker Compose.
- **manage-marketplace** — reference for installing, updating, and removing Claude Code
  plugins and marketplaces.

## Install

From this marketplace:

```bash
claude plugin marketplace add lichens-ai/ai-dev-tools
claude plugin install claude-tools@lichens-ai-dev-tools
```

## Use it

- `/claude-tools-manager` — install or update the claude-tools setups in this project, then get plugin suggestions for its stack.
- `/claude-light` — apply the light-mode local settings to the current project.
- `/setup-claude-guardrails` — install the scope and `.env` guardrails in the current project, pick allow rules for its verification commands, optionally let Claude install pnpm dependencies in linked worktrees (inside the sandbox), and optionally let an exact Electron launch command run outside the sandbox for GUI app testing.
- `/setup-claude-just-usage` — make Claude use the repo's `just` recipes, per justfile level.
- `/setup-claude-auto-lint-format` — lint and format every file Claude edits, reporting only problems.
- `/setup-communication-rules` — make Claude answer simply and shortly, with examples.
- `/fix-cve [report issue URL | secret scan findings]` — fix this week's dependency report on a branch and walk through the waiting Renovate PRs, deciding the hard items with you; or paste secret scan findings to check them and ignore the false positives.
- `/setup-dependency-automation [repo path]` — make a repo handle Renovate PRs like ai-dev-tools: CVE gate, weekly report, auto-merge of routine updates.
- `/super-help` — ask a question about the Claude Code AI Dev Tools ecosystem.
- `/help-server` — start the help server and open its dashboard in the browser.
- `/manage-marketplace` — ask about plugin/marketplace install, update, or removal commands.
