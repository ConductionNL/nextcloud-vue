## Why
A review grid keeps more per row than its cells: a mentor comment, a lifecycle, a finalise action that only makes sense in one state. The `data-matrix` widget could show cells only, so those had to be custom code.

## What changes
- `rowColumns` (`[{ field, label }]`) add read-only columns after the cell columns that show a plain field of the row record.
- `rowActions[].when` offers a row action only on rows where a condition on the row record holds.
- `readOnlyWhen` makes the cells of a row read only where a condition on the row record holds. `CnDataMatrix` gets a `rowReadOnlyKey` prop for it.

Story: ConductionNL/nextcloud-vue#3973. Builds on data-matrix-embedded-cells (#3972).
