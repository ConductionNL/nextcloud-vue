# Design: header-figure-value-font

- kpi-card.css: the stacked value rule reads `var(--cn-kpi-stacked-value-line-height, 1)`, the board stacked rule
  `var(--cn-kpi-stacked-value-line-height, 1.1)`.
- CnHeaderWidget: `.cn-header-widget__figure` sets `--cn-kpi-stacked-value-line-height:
  var(--cn-header-figure-value-line-height)`. Unset, that is the guaranteed-invalid value, so the fallbacks above apply.
- CnHeaderWidget: `.cn-header-widget__figure :deep(.cn-kpi-card__value)` gets
  `font-family: var(--cn-header-figure-value-font-family, inherit)`; no rule sets a font family on KPI values today,
  so `inherit` is what they already compute.
