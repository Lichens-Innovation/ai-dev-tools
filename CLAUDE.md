# ai-dev-tools

Claude Code plugin marketplace. Each plugin is in `plugins/<name>/`.

- **Bump `version`** in `plugins/<name>/.claude-plugin/plugin.json` (only there) in any PR that changes the plugin: new skill minor, fix or tweak patch. Without it, installed copies never update. If another open PR on the plugin merges first, rebase and take the next version.
- **Never edit the root `skills/`, `agents/`, `rules/`:** CI rebuilds them from `plugins/*/`.
- **New or renamed skill:** update `plugins/<name>/README.md` ("What's inside", "Use it") and add `skills/<skill>/README.md`.
- **Commit or push only when asked**, from a branch, never with secrets.
- **Commits:** `feat:`, `fix:`, `docs:`, `chore:`.
- **Run the tests of what you change:** hook scripts have a `test-*.sh` beside them; run it with `bash`, never `sh`.
