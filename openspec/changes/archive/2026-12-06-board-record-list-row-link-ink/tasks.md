# Tasks: board-record-list-row-link-ink

- [x] 1.1 Test: a record-list row link hands the theme the main ink and no underline (`tests/css/lookBoardRecordListRowLink.spec.js`, red on development).
- [x] 1.2 The rule.
- [x] 1.3 Live: DqContact "Zaken" rows read without underline, meta muted, on :8080 with thematiq.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow): on a DqContact page (a person who is the requester of 2026-4832 and 2026-4833) both Cases rows read text-decoration none, title in the main ink (#222222, `--color-main-text`) and the `cn-record-list__meta` line in the muted ink (#6b6b6b, `--color-text-maxcontrast`). Checked on plain Nextcloud theming; the rule reads only those theme variables, which thematiq sets.
