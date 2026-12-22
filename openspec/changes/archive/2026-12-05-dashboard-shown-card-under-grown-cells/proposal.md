# Proposal: dashboard-shown-card-under-grown-cells

## Why

dossiq's supervision plan hides its forecast and capacity-proposal notices with `visibleWhen` while they have no row.
When the year control then made a notice's condition true, the notice came back at its authored row, but the
size-to-content cards above it (the quarterly overview, the risk rows) had grown past that row. GridStack pushed the
grown cards below the notice: the forecast was painted above the quarterly overview and the risk rows left the screen.
The same happened to a card the layout moved down to make room again.

## What changes

- CnDashboardGrid adds a card the layout brings in under the cards above it in the same columns, as the grid holds
  them, when the authored row lies inside a grown cell.
- A card the layout moves down stops under those cards too; with nothing in the way it goes where the layout puts it.

Nothing changes on a reflowed (narrow) grid or for a card the grid already holds in place.
