# Use just commands

<!-- Template: one per level. Loads every session: aim for under 1.2 KB. A bullet list, never a table (prettier pads tables). -->

A hook denies the tools these `just` recipes wrap: use the recipe. Run `just` from <level dir, or "the repository root">; `just --list` shows the rest.

- `just <name> [params]`: <a few words> (not `<raw tool>`)
- <Minor recipes, grouped on one line>: `just a`, `just b`, `just c`
- <Only if the level uses `_quiet`:> `<recipes>` print a summary on success, the last 80 lines and a log path on failure: read the log, don't rerun the raw tool (`FULL_OUTPUT=1` streams all).
- <Only if needed: a service or env var a recipe needs, a raw-tool form that stays allowed, a non-just replacement (LSP, a skill).>
- No recipe fits? Ask before running the raw tool.
