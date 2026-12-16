# Tasks: board-index-header-wraps

- [x] 1.1 Test: the board index header and its sort label wrap without an ellipsis (`tests/css/lookBoardIndexHeaderWraps.spec.js`, red on development).
- [x] 1.2 The rules.
- [x] 1.3 Live: DqOrganisaties headers read "KvK-nummer", "Lopende zaken" in full on :8080.
  - Live 5 Dec 2026 (or-x3, NC 34 + PostgreSQL 16, dossiq development aa1dbfa9 locking 2.312.0-dev.19, board look, language nl, 1440 wide): the Organisaties headers read "KvK-nummer", "Lopende zaken" and "Laatste contact" in full in a 59px header row, none clipped. "Open tickets" is not on this stack: pipelinq is not installed, so the column is absent.
