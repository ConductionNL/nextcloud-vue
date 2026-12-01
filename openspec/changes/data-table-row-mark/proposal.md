# A table row can carry a mark in the colour of its state

## Why
Board kvk/Dashboard draws each list row ("Mijn werk", "Vragen van het KCC") with a 4px coloured bar at its start:
red when overdue, orange when due soon, the primary colour otherwise. compdiff measures it as the first row's left
inset (23 on the board vs 35 live). Lists elsewhere (case queues, ticket lists) want the same at-a-glance state.

## What changes
- CnDataTable: new prop `rowMark` (`(row) => 'overdue'|'soon'|'ok'|null`, default null). A named row draws a
  decorative 4px bar at the start of its first cell; the cell's text starts 12px after it. Colours via
  `--cn-row-mark-overdue|soon|ok` (defaults: error, warning, primary), size via `--cn-row-mark-width|gap|inset`.
- CnObjectListWidget: `content.rowMark`, a due rule `{ field, soonDays?, variantWhen? }` (the board views' shape,
  `utils/dueRule.js`), feeds the table's `rowMark`.
- Default null: every existing table and list is unchanged.
