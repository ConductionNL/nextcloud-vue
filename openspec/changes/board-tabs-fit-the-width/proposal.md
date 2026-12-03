# Proposal: board-tabs-fit-the-width

## Why

Ruben's review of the KVK movie (3 Dec 2026, item 4): pipelinq's organisation page draws nine tabs (Overview,
Establishments, Officers, Beneficial owners, Cases, Contact moments, Contact persons, Files, History). In the board look
the folder-tab strip wraps, so on a laptop-wide page those tabs fall onto two rows.

## What changes

- In the board look a `line` CnTabs strip keeps one row. The tabs that do not fit its width go, in strip order, under
  a "More…" menu drawn as the last folder tab.
- Picking a tab there opens it and draws it as the last tab under its own name, joined to the menu's chevron, until
  another tab is picked or a tab in the strip is opened.
- The menu sits outside the tablist, as the existing "More" menu does. Tab widths are measured once while every tab is
  drawn; a resize or a pick only lays the strip out again.
- CnTabs gains `fitWidth` (default `true`); `false` keeps the wrap. Outside the board look nothing changes.

The look of the "More…" tab follows the board demo-business-style draws for the same review item; this change uses the
board's folder-tab chrome until that board lands.
