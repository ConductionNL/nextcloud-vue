# Design

One CSS variable on the scoped `.cn-cell-renderer__next-action--bordered.button-vue` rule:
`color: var(--cn-next-action-color, var(--color-main-text))`.

A host sets it on the widget placement (launchpad `styleConfig.cssVars`). A custom property that holds `var(...)` is resolved
where it is declared, so `--cn-next-action-color: var(--color-main-text)` set on the widget carries the page's main text
colour into the button, past the theme's per-button redefinition of `--color-main-text`.
