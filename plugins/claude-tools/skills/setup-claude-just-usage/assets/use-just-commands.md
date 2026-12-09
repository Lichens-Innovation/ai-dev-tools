# Use just commands

<!-- Template: one per level. Loads every session: under 800 bytes, never above 1.2 KB. A bullet list, never a table (prettier pads tables). Bare recipe names, grouped; no doc comments; wildcards for shared prefixes; no recipe table copied from docs. -->

A hook denies the tools `just` wraps. Run `just` from <level dir, or "the repo root">; `just --list` has the rest.

- Checks: `<build>`, `<lint>`, `<test>`, `<format-check>` (bare names; a few words only where the name misleads). They print a summary, or the last 80 lines and a log path on failure: read the log, don't rerun the raw tool (`FULL_OUTPUT=1` streams all).
- Never run: `<prefix>-*`, `<recipe>` (<why in a few words>; see <doc>).
- <Only if needed: a service or env var a recipe needs, a raw-tool form that stays allowed, a non-just replacement (LSP, a skill).>
- No recipe fits? Ask before running the raw tool.
