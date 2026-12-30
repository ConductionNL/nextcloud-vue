# A reference line can differ per category

## Why

The commercial dashboard (board conduction/LpCommercial, "Prognose per maand")
draws invoiced and weighted pipeline per month as stacked bars against a target
that differs per month. `referenceLines` draws one value across the whole chart.

## What changes

- A `referenceLines` entry may carry `values` (a list in category order, or a
  map from category key to value) or `valuesPath` (that list or map in the
  endpoint answer). It is drawn as a short line at each category's value on a
  vertical bar, line or area chart, in the line's colour; the label (translated,
  `{value}` filled) sits on the last one. A category without a value gets none.
- Single-value lines draw as before, and can sit beside a per-category one.

Generic: any per-period target, budget or norm. Without `values` nothing changes.
