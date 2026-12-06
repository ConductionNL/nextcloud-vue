# Tasks: linked-row-hidden-checkbox-input

- [x] table.css: the linked-row lift skips the checkbox switch input
- [x] Test: tests/css/tableLinkedRowCheckboxInput.spec.js
- [ ] Live: DqZaaktypen / DqZaken row 66 after release
  Seen live 2026-12-06 on NC34+PG16, OpenRegister main 125805e2, dossiq development fdafd835 (nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, compared with the board on design-system main rendered at 1440: DqZaaktypen rows 67 / 75 (two-line names), the selection cell holds the 34px checkbox only, so the input no longer takes 40px; the board draws 66. The pixel comes from the name cell (67 tall), not from this change.
