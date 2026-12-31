# Proposal: stat-widget-variant-field

## Why
A dashboard tile can only be coloured by its own figure (`variantWhen`). The
Hydra dashboard shows each Claude account's weekly usage, and its feed has
already worked out whether the usage is on pace (`paceStatus`: success,
warning, error). The tile cannot use that: `overrides` and
`objectField.resolve.variantField` read the detail-page record, which a
dashboard does not have.

## What changes
- `CnStatWidget` accepts `content.variantField`, a dot-path into the endpoint
  payload, and an optional `content.variantMap` that turns the data's own
  words into variant names.
- The named variant colours the tile. An unknown value (after mapping) is
  ignored and the tile falls back to `variantWhen`, as before.
- Precedence of the colour: override, `variantField`, `variantWhen`, the
  countdown threshold, the at-limit warning, the resolved row, the static
  `variant`. Badge mode follows the same order.

## Impact
- `src/components/CnStatWidget/CnStatWidget.vue` (computed `dataVariant`,
  `variantColor`, `badgeVariant`, the `content` prop JSDoc), `docs/components/cn-stat-widget.md`.
- Additive: a tile without `variantField` renders as before.
