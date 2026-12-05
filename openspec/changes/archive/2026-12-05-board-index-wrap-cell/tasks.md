# Tasks: board-index-wrap-cell

- [x] 1.1 Test: the board index stylesheet lets a `cn-cell--wrap` cell's renderer wrap (`tests/css/lookBoardIndexWrapCell.spec.js`, red on development).
- [x] 1.2 `look-board-index.css` rule for `td.cn-cell--wrap > .cn-cell-renderer`.
- [x] 1.3 Live: DqTaken titles wrap on :8080 once dossiq sets `cn-cell--wrap` on the Task and Subject columns.
  - Live 5 Dec 2026 (or-x3, same stack, board look): the Taak and Onderwerp cells carry `cn-cell--wrap`, their renderer computes `white-space: normal`, and the rows are 82 to 105px high with the titles on two lines.
