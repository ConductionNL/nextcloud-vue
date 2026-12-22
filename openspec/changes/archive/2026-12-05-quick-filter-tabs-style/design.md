# Design

- A new `variant` prop rather than a third `mode`: `mode` picks the control (chip strip or select), `variant` only how
  the strip is drawn, so overflow, counts, `fit` and multiple selection keep working unchanged.
- In the board look the chips are a group of pressed buttons (they filter, they do not switch a panel). Tabs read as
  tabs, so `variant="tabs"` keeps `role="tablist"` / `role="tab"` / `aria-selected` in every look.
- The CSS lives in the library sheet, not the component's scoped style, so a token set reaches every value through
  variables. The selectors repeat the variant class to beat the component's scoped chip rules and the board look's
  chip rules regardless of sheet order; they hand the tab's radius and weight to the `--nldesign-component-button-*`
  tokens that a theme applies with `!important`.
- Defaults follow the Nextcloud theme: line `--color-border`, active `--color-primary-element`, count pills
  `--color-background-dark` / `--color-primary-element-light`.
