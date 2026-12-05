# A row mark can be muted by a condition on the row

## Why
A work list marks each row with a bar in the colour of its deadline (overdue, soon, ok). A row whose work is paused,
for example a case waiting on the customer, is not late on the handler's side, yet its deadline still paints it red or
orange. Boards (kvk/Dashboard "Mijn werk") draw such a row with a grey bar. `content.rowMark` reads a date only, so no
configuration can draw it.

## What changes
- CnObjectListWidget `content.rowMark` takes an optional `mutedWhen`: a condition `{ field, op?, value? }` or a list of
  them (the `rowClass` `when` shape, shared `visibleWhen` operators). A row it holds on draws the `muted` mark, whatever
  its date.
- CnDataTable `rowMark` accepts the state `muted`, drawn in `--cn-row-mark-muted` (default `--color-text-maxcontrast`).
- Without `mutedWhen` nothing changes: every existing configuration renders as before.
