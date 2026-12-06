# Tasks: board-r31-chip-ink-notes-date

- [x] 1.1 Tests (red first): `tests/css/lookBoardNeutralChipInk.spec.js`, `tests/components/CnNotesCardBoardDate.spec.js`.
- [x] 1.2 CSS and the board date in the notes card.
- [ ] 1.3 Next measurement of DqContacten and DqTaak.
  - Measured 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): DqContacten chip initials draw `--cn-board-text-soft` (on plain Nextcloud theming color-mix(#222222 45%, #6b6b6b), #4a4a4a) on the normal line height: holds. DqTaak Notities wrote "6 dec, 01:20" where the DqTask board writes "6 okt 11:10" (no comma; only an appointment carries one): fixed in this PR (`formatBoardDateTime` separator, CnNotesCard passes a space; `CnNotesCardBoardDate.spec.js` red first). Tick once dossiq locks the -dev that carries it.
