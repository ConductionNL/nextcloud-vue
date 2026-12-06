# Tasks: board-task-cards-rows

- [x] 1.1 Test (red first): `tests/components/BoardTaskCardsRows.spec.js` and `tests/css/lookBoardTaskCardsRows.spec.js`.
- [x] 1.2 Day tile and text wrapper on CnEventsCard, initials tile on CnNotesCard.
- [x] 1.3 Board-look CSS for both rows.
- [x] 1.4 Next measurement of DqTaak after the release.
  Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: hairline above every row, 12px padding, 32px round tile on the primary tint, 12px to the text, title 15/600, meta 13px muted, as the board. A note row was 66 tall against an appointment row 62: the note's paragraph kept its 4px bottom margin. Dropped in the board look (this PR); live with the rule injected both read 62 (board 60, the 2px are the font's normal line height on the title and meta).
  - Measured 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): DqTaak Notities rows carry a 1px hairline above each row with 12px block padding and a 32px initials tile on the light primary ground (rgb(229, 239, 245)). Afspraken not measured: the calendar app is not on this stack, so no appointment can be linked; left open for that half.
