# Tasks: board-history-card-ruled-start

- [x] 1.1 Test (red first): `tests/css/lookBoardHistoryCardRuledStart.spec.js`.
- [x] 1.2 Board-look CSS. The live probe on :8080 read a content padding of 9.75, a hairline of 1 and a row padding of 12.
- [x] 1.3 Next measurement of DqTaak.
  - Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, dossiq development c8425a1c, nextcloud-vue 2.312.0-dev.23, 1440x900, task 'Herstel inplannen bij de aannemer': the side card Historie opens on the first row's hairline 6.0px under the title (`cn-audit-card__row--stacked`, border-top 1px, padding-top 12px) and the first action "Taak aangemaakt" 19.0px under it, as the board draws.
