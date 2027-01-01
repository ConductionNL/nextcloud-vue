# Pill and basis-point formatters

## Why
A vendor scorecard in shillinq (`VendorPerformanceIndex`, `VendorPerformanceDetail`, shillinq#5016) stays a custom page because the library cannot show a value as a mapped, coloured pill through `format`, cannot show a value stored in basis points as a percentage, and has no previous-record trend. Pages are manifest configuration, so these belong in the cell renderer that index columns and detail fields share (story ConductionNL/nextcloud-vue#3785).

## What changes
- `format: { style: 'basisPoints', decimals? }` renders a number of basis points as a localized percentage: `1250` is `12,5%` for a Dutch reader and `12.5%` for an English one. Without `decimals` it shows up to two fraction digits. A missing value renders as an empty cell, as every built-in format does.
- `format: { style: 'pill', values }` renders the value as a `CnStatusBadge`. `values` maps a stored value to `{ label, variant }` or to a variant string. The label is translated through the host's `cnTranslate`. An unmapped value shows as a neutral (`default`) pill carrying the value itself. An empty value renders as an empty cell.
- Both go through `CnCellRenderer`'s `format` prop, so index columns and detail fields that pass `format` get them without code.

## Later slice
The previous-record trend beside a detail field (up, down, equal against the previous record of the same group) needs a read of that record. It follows in its own slice of this story.

## Out of scope
The existing `badge` widget and its `colorMap` are unchanged. `format.style: 'pill'` is the format-level equivalent, for a column that declares a `format` rather than a widget.
