# Tasks: board-note-rows-tile-room

- [x] 1.1 Test (red first): `tests/css/lookBoardTaskCardsRows.spec.js` (2 new), `tests/components/CnNotesCardDeleteButton.spec.js`.
- [x] 1.2 CSS and the Delete/Reply rules, probed headless (text 44, rows 60).
- [ ] 1.3 Next measurement of DqTaak.
  - Measured (or-x3, 6 Dec): Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, dossiq development c8425a1c, nextcloud-vue 2.312.0-dev.23, 1440x900, task 'Herstel inplannen bij de aannemer', two notes made through `/api/v1/flow-tasks/{id}/notes`: the tile no longer covers the text (tile x323 w32, text at 44px from the note's left, `padding-left: 44px`), but a note row is 66px where the probe read 60 and the board about 61. Left open for that 5-6px. Cause, read live: the note body is now the markdown `cn-note-body`, whose `.cn-note-body__paragraph` keeps `margin: 0 0 4px` (body 23px for one 19px line), and the header sits 2px under it; padding 12 + body 23 + 2 + header 16 + 12 = 65-66. A board-look rule dropping the last paragraph's bottom margin inside `.cn-notes-card__body` brings it to about 61.
