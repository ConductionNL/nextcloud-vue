# Tasks: board-overdue-row-edge

- [x] 1.1 Test: the board stylesheet draws a 4px error edge on a `cn-row--overdue` row (`tests/css/lookBoardOverdueRow.spec.js`, red on development).
- [x] 1.2 The rule in `look-board-index.css`.
- [x] 1.3 Live: DqTaken overdue tasks show the red edge on :8080 (dossiq Tasks `rowClass`).
  - 5 Dec 2026 (larpinq overflow, same stack, dossiq locking 2.312.0-dev.23 which carries the --color-element-error fix): as pieter, Tasks (All and Overdue lenses): the overdue row "Bezwaarschrift aanvullen bij de indiener" has class cn-row--overdue and its first cell draws rgb(201, 0, 0) 4px 0 0 0 inset; non-overdue rows draw no edge.
  - 5 Dec 2026 (or-x3, NC 34 + PostgreSQL 16, dossiq locking 2.312.0-dev.19): the rule applies to every overdue row, but the edge drew rgb(255, 231, 231): on Nextcloud 34 `--color-error` is the pale error background. Fixed in this PR to `var(--color-element-error, var(--color-error))`; with that rule the edge reads rgb(201, 0, 0) (board #cc0000). Tick after dossiq takes the next -dev.
