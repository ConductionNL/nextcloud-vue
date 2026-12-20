# The links widget takes up to eight columns

## Why
Board kvk/LpStart draws "Snel naar" as one row of eight equal tiles across the full grid width. CnLinksWidget clamps
its column count to 6, so a consumer has to split the row into two widgets of four. Two widgets draw two frames and
a gap that is not the tiles' own gap (compdiff kvk-LpStart 20261202-0756).

## What changes
- `CnLinksWidget` clamps `content.columns` to 1–8 instead of 1–6. The default stays 3, and every stored value from 1
  to 6 renders as before.
- `CnLinksWidgetForm` keeps its 1–6 field. Wider rows are set by configuration (seed or API); widening the form is a
  later change with its own strings.
