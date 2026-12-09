---
paths:
  - "apps/*/src/**/*.css"
  - "apps/*/src/**/*.scss"
  - "apps/*/src/**/*.tsx"
  - "packages/ui/**/*.tsx"
  - "packages/styles/**/*.css"
  - "packages/styles/**/*.scss"
---
<!-- design-plugin:theme-rule bdeb650294f1 -->
# Theme and colors

Colors (and spacing, type, breakpoints where the theme has them) come from one generated theme: change the inputs and regenerate, never edit a generated file or hard-code a value the theme has.

- Inputs, the only hand-edited file: `packages/styles/theme/theme.inputs.css`. Generated, never edit: `packages/styles/theme/generated/` (`theme.css`, `scheme.css`, `tailwind.css`, `palette.json`, `_tokens.scss`).
- After any input change run `pnpm --filter @repo/styles palette`; act on its contrast `FAIL` and `WARN` lines.
- No hex, `rgb()`, `hsl()` or named color in components, stylesheets or style props: use semantic tokens (`--bg`, `--bg-elevated`, `--text`, `--text-muted`, `--border`, `--primary-bg`, `--danger-text`…) as `var(--X)`, never as JS values.
- On a solid fill use its `--text-on-X` (`--text-on-primary` on `--primary-bg`), never white or black.
- Tokens flip with the mode: no hand-written light/dark values, no `prefers-color-scheme` in components.
- A state (hover, active, disabled) uses its own token, never alpha on another one.
- Use the namespaced utilities (`text-lichens-muted`, `bg-lichens-elevated`, `border-lichens`, `text-lichens-on-primary`), without project aliases (`bg-surface`) or opacity modifiers (`bg-lichens-hover/50`).
- Spacing, type, radius and breakpoints: Tailwind's scale (`p-4`, `text-sm`, `rounded-md`), no pixel literals in style props.
- In Sass use the names from `packages/styles/theme/generated/_tokens.scss` (`$text-muted`…), not hand-written `var()`, and no Sass math or color functions on them (`calc()` or a scale step instead).
- Missing token or state: ask the user; never invent a value or name, or add a one-off.
- A semantic token on the wrong scale step: add a token override at the end of the inputs file, then regenerate.
- Mode-independent colors (file-type icons, brand logos) are not theme colors: keep them out of the inputs.

## Project notes

Notes here are kept when the plugin updates this rule.

- The legacy tokens (`--ink`, `--bg-2`, `--primary-dim`, `--line`…) in `packages/styles/scss/abstracts/_tokens.scss` and the shadcn aliases in `shared-styles.css` are not yet migrated to the generated theme: the app does not import it yet. Rewiring components is a separate step; leave the legacy tokens alone until then.
- Mode is toggled with the `.dark` class today; the generated `scheme.css` uses `color-scheme` instead.
