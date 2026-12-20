# board-table-tag-font-weight

## Why
`--cn-board-tag-font-weight` (board-tag-font-weight-option) did not reach a tag in a board table cell: the more
specific rule `.cn-look-board .cn-table-container--board .cn-data-table .cn-status-badge` set `font-weight: 600`
outright. An object-list widget that set the option still drew its row tags at 600.

## What changes
That rule reads `var(--cn-board-tag-font-weight, 600)` too. Default unchanged (600).
