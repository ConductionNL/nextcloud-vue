---
kind: code
---

# Proposal: board-overlay-flag

## Summary

Menus, dropdowns and the modal mask that Nextcloud teleports to `<body>` take the board look through 38 rules
scoped `body:has(.cn-look-board):not(:has(.cn-look-nextcloud))`. With `<body>` as a `:has()` subject, every DOM
insert during a page's first render invalidates the whole page's style. Measured on a LaunchPad Workspace load
(admin, 14 widgets, mean of 3 traces): 8,097 elements restyled and 244 ms of style recalculation; with the scope
replaced by an attribute on `<html>`, 3,676 elements and 144 ms.

## Scope

1. The 38 rules (`css/look-board.css`, `css/dialog.css`) start with `html[data-cn-board-look][data-cn-board-overlays]`
   instead. Its specificity is the old scope's, (0,2,1), so no cascade outcome changes.
2. `watchBoardOverlays()` sets `data-cn-board-overlays` on `<html>` while a `.cn-look-board` element is on the page
   and no `.cn-look-nextcloud` one is (the old `:has()` condition), and keeps it in step through a MutationObserver
   whose callback runs before the browser renders. `enableBoardLookStyle()`, which every board-look surface calls
   before its first render, starts it.
