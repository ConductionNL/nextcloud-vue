# Tasks: board-checklist-rows

- [x] 1.1 Test (red first): `tests/css/lookBoardChecklistRows.spec.js`.
- [x] 1.2 Board-look CSS, probed live with the rules injected (box 23, label 53, pitch 32).
- [x] 1.3 r25 measurement of DqTaak after the release.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow, a task with three checklist items): the first 18px box starts 23px into the card, the label follows 10px after it in weight 600, items are 12px apart (a 32px pitch). The label sits at 51 rather than the 53 measured with 20px boxes, because board-r31 made the boxes 18px; the requirement (10px after the box) holds.
  - Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: box at 23, 18px, pitch 32, weight 600, first label 53-54 under the title top as on the board. The label sat 2px short (28 vs the board's 30 from the title): the 10px gap dated from the 20px box, and the r31 18px box left it there. Gap now 12px (this PR); with the rule injected live the label reads 30, as the board.
