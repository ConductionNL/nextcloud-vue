# Tasks: board-notice-slotted-icon

- [x] 1.1 Test (red first): `tests/css/lookBoardNoticeSlottedIcon.spec.js`.
- [x] 1.2 Board-look CSS, probed headless (48 -> 44).
- [x] 1.3 Next measurement of DqSociaalDomein.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow): on the same Jeugdwet case the side notice "Bijzondere persoonsgegevens: gezondheid" draws its icon 18px wide, 16px into the notice and 2px down in the note card; the text starts 44px into the notice, 10px after the icon.
  - Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: notice "Bijzondere persoonsgegevens" text at 44 and 16 down, icon 18px at 16, notice 300 wide; board identical.
