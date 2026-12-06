# Tasks: board-checklist-rows

- [x] 1.1 Test (red first): `tests/css/lookBoardChecklistRows.spec.js`.
- [x] 1.2 Board-look CSS, probed live with the rules injected (box 23, label 53, pitch 32).
- [x] 1.3 r25 measurement of DqTaak after the release.
  Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: box at 23, 18px, pitch 32, weight 600, first label 53-54 under the title top as on the board. The label sat 2px short (28 vs the board's 30 from the title): the 10px gap dated from the 20px box, and the r31 18px box left it there. Gap now 12px (this PR); with the rule injected live the label reads 30, as the board.
