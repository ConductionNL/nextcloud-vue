# Proposal: dashboard-resize-keeps-row-order

## Why

CnDashboardGrid puts every card back on its layout row after a layout change
and after each round of cells measured to their content (`placeInRowOrder`).
GridStack's own resize pass (`onResize`: the grid's container got wider or
narrower, e.g. when the page's scrollbar appears during load) measures the
size-to-content cells inside its own batch, where the row order cannot be
written, and the batch's commit packs a packing grid (`float: false`). Cards
then rose into the room of hidden cards above them and only went back on the
next content growth: on LaunchPad's Zuiddrecht Permits team board the cards
under the hidden case lists rose ~400 px at ~600 ms and dropped back at
~900 ms, a visible jump, and the calendar below the fold was reported in view
while it stood risen, so it mounted and its read ended the page.

## What

After GridStack's `onResize`, CnDashboardGrid places the clear rows and puts
the cards back in their row order, in the same task, so the resize pass never
leaves a packed layout on screen.
