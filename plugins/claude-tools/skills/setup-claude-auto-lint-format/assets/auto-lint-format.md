---
paths:
  - "<each match glob of the config; a glob without / becomes **/<glob>>"
---

<!-- Template: fill from .claude/hooks/auto-lint-format.json, then drop this comment. Path-scoped: loads only once Claude reads a matching file. Keep it this short. -->

# Auto lint and format

A hook runs <tools, e.g. `ruff`, `eslint`, `prettier`> on <the files, e.g. `*.py`, `apps/web` `*.ts`> after each Write/Edit and fixes style: don't run them on those files. Run them yourself on files changed through Bash. While working, run only the type check and the tests your change affects; the full verification<, e.g. `just verify`,> runs once, at the landing (merge or PR), by whoever lands.
