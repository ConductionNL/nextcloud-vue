# A cell that marks its row with a toned bar

## Why
List cards on dashboards (board kvk/Dashboard "Vragen van het KCC" and "Mijn werk", the work lists of kvk/LpStart)
open every row with a 4px coloured bar: orange when a deadline is close, red when it has passed, the primary colour
otherwise. CnObjectListWidget rows have no way to draw that bar, so a list card reads as plain text rows and its first
row starts where the board's bar is not.

## What changes
CnCellRenderer gets a built-in `widget: "mark"`: a 4px bar, at least 36px high, down its cell. Its tone comes from
`widgetProps.variantWhen` rules on the days until the cell's date (the `date` widget's rules, `resolveDateVariant`),
else `widgetProps.variant`, else `primary`. Tones: `primary`, `neutral`, `success`, `warning`, `error`, each a
Nextcloud colour variable. The bar is decorative (`aria-hidden`): the row's other cells say what it means.

Any column list that reaches CnCellRenderer can use it (CnObjectListWidget, CnDataTable, CnIndexPage). Without the
widget nothing changes.
