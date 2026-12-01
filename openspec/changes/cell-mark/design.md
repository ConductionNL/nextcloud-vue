# Design
- A cell widget, not a row option: a column list already orders and sizes its cells (`width`), so the bar is the first
  column and a consumer can put it anywhere. A theme sets the cell's padding.
- The rules are the date widget's own (`resolveDateVariant`), so one `variantWhen` colours a deadline's text and its
  row's bar alike. `danger` reads as `error`, as there.
- Colours are Nextcloud variables only (`--color-primary-element`, `--color-text-maxcontrast`, `--color-success`,
  `--color-warning`, `--color-error`); a theme maps them.
