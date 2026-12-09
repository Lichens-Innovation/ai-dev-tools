---
paths:
  - "**/*.css"
  - "**/*.scss"
  - "**/*.tsx"
  - "**/*.jsx"
---
<!-- design-plugin:theme-rule -->
# Theme and colors

Colors (and spacing, type, breakpoints where the theme has them) come from one generated theme: change the inputs and regenerate, never edit a generated file or hard-code a value the theme has.

- Inputs, the only hand-edited file: `{{INPUTS}}`. Generated, never edit: `{{GENERATED}}`.
- After any input change run `{{PALETTE_COMMAND}}`; act on its contrast `FAIL` and `WARN` lines.
- No hex, `rgb()`, `hsl()` or named color in components, stylesheets or style props: use semantic tokens (`--bg`, `--bg-elevated`, `--text`, `--text-muted`, `--border`, `--primary-bg`, `--danger-text`…) as `var(--X)`, never as JS values.
- On a solid fill use its `--text-on-X` (`--text-on-primary` on `--primary-bg`), never white or black.
- Tokens flip with the mode: no hand-written light/dark values, no `prefers-color-scheme` in components.
- A state (hover, active, disabled) uses its own token, never alpha on another one.
<!-- tailwind -->
- Use the namespaced utilities (`text-{{NAMESPACE}}-muted`, `bg-{{NAMESPACE}}-elevated`, `border-{{NAMESPACE}}`, `text-{{NAMESPACE}}-on-primary`), without project aliases (`bg-surface`) or opacity modifiers (`bg-{{NAMESPACE}}-hover/50`).
- Spacing, type, radius and breakpoints: Tailwind's scale (`p-4`, `text-sm`, `rounded-md`), no pixel literals in style props.
<!-- /tailwind -->
<!-- css -->
- Spacing, font sizes, radius and breakpoints: the inputs file's tokens (`--spacing-md`, `--text-sm`, `--radius-md`…), no literal values.
<!-- /css -->
<!-- sass -->
- In Sass use the names from `{{SASS_FILE}}` (`$text-muted`…), not hand-written `var()`, and no Sass math or color functions on them (`calc()` or a scale step instead).
<!-- /sass -->
- Missing token or state: ask the user; never invent a value or name, or add a one-off.
- A semantic token on the wrong scale step: add a token override at the end of the inputs file, then regenerate.
- Mode-independent colors (file-type icons, brand logos) are not theme colors: keep them out of the inputs.

## Project notes

Notes here are kept when the plugin updates this rule.
