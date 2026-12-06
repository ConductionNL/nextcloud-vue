# Tasks: linked-row-hidden-checkbox-input

- [x] table.css: the linked-row lift skips the checkbox switch input
- [x] Test: tests/css/tableLinkedRowCheckboxInput.spec.js
- [ ] Live: DqZaaktypen / DqZaken row 66 after release
  - 6 Dec 2026 (or-x3, live dossiq development on 2.312.0-dev.23, NC 34 + PG 16): the fix holds. The switch input is `position: absolute`, and the selection cell's content is 23px, so the checkbox no longer sets the row. Single-line rows on DqZaaktypen and DqZaken now measure 67px, down from 69. The remaining 1px is the name cell: 1px top border, 14 + 14 padding and 38px of title plus secondary line. That is not the checkbox, so the task stays open for the board's 66.
