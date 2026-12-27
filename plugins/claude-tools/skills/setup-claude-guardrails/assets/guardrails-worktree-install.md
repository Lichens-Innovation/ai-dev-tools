# Worktree installs

Exception to "ask the user" for package installs, only if `$GUARDRAILS_PNPM_STORE` is set: in a linked worktree with a `pnpm-lock.yaml` and no `node_modules`, run this yourself, alone in the call, with every flag (timeout 10 min):

`XDG_RUNTIME_DIR=$TMPDIR ELECTRON_SKIP_BINARY_DOWNLOAD=1 pnpm --dir <worktree> install --frozen-lockfile --store-dir "$GUARDRAILS_PNPM_STORE" --config.side-effects-cache-readonly=true`

If it fails, don't retry: ask for `! pnpm --dir <worktree> install`. Never for the main checkout, `add` or `update`.
