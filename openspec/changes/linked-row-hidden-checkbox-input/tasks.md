# Tasks: linked-row-hidden-checkbox-input

- [x] table.css: the linked-row lift skips the checkbox switch input
- [x] Test: tests/css/tableLinkedRowCheckboxInput.spec.js
- [ ] Live: DqZaaktypen / DqZaken row 66 after release
  - 5 Dec 2026 (larpinq overflow, NC 34 + PostgreSQL 16, dossiq development locking 2.312.0-dev.23, Zuiddrecht set): the fix holds: on DqZaaktypen the checkbox switch input stays `position: absolute` and a two-line linked row is 67px with the selection column and 67px with it hidden. Not ticked: the row is 67px, not the board's 66px; the extra pixel is not the selection column (cells 14px + 14px padding, 1px top border, 19px + 17px text lines, actions button 34px). DqZaken two-line rows are 86px (more columns), not measured against the board here.
