# Tasks: board-checklist-rows

- [x] 1.1 Test (red first): `tests/css/lookBoardChecklistRows.spec.js`.
- [x] 1.2 Board-look CSS, probed live with the rules injected (box 23, label 53, pitch 32).
- [x] 1.3 r25 measurement of DqTaak after the release.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow, a task with three checklist items): the first 18px box starts 23px into the card, the label follows 10px after it in weight 600, items are 12px apart (a 32px pitch). The label sits at 51 rather than the 53 measured with 20px boxes, because board-r31 made the boxes 18px; the requirement (10px after the box) holds.
