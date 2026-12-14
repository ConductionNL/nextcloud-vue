# Tasks: board-person-chip-row-height

- [x] 1.1 Test (red first): `tests/css/lookBoardPersonChipRowHeight.spec.js`.
- [x] 1.2 Board-look CSS, probed headless (63 -> 66).
- [x] 1.3 Next measurement of DqContacten.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23; pipelinq lane overflow, three people in Zuiddrecht): DqContacten rows measure 66px (the last 65.5 without its rule), 14px padding above and below, a 36px grey chip (`cn-cell-renderer__avatar-initials--neutral`), the name 15/600 and the address 14px on the normal line height 2px under it.
