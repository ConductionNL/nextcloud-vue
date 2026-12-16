# board-tag-font-weight-option

## Why

In the board look every CnStatusBadge draws at weight 600. Some boards draw a tag in a list card at 500 (the KvK
dashboard's case-type pills in "Mijn werk" measure 600 live against 500 on the board). Changing the weight for all
would move every other demo, so the weight becomes an option with today's value as default.

## What changes

- `.cn-look-board .cn-status-badge` reads `font-weight: var(--cn-board-tag-font-weight, 600)`.
- A surface (a widget's `styleConfig.cssVars`, a page, a theme set) sets `--cn-board-tag-font-weight` on an ancestor.

## Impact

No visual change unless the variable is set.
