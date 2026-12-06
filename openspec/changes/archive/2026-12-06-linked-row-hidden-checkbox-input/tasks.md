# Tasks: linked-row-hidden-checkbox-input

- [x] table.css: the linked-row lift skips the checkbox switch input
- [x] Test: tests/css/tableLinkedRowCheckboxInput.spec.js
- [x] Live: DqZaaktypen / DqZaken row 66 after release
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow): DqZaaktypen and DqZaken one-line rows measure 67px, the board's 66 plus the 1px row rule (14px padding, 38px title block); the selection cell's content is 23px and the switch input stays `position: absolute; z-index: -1`. Re-injecting the old lift on the input makes the same rows 69px. A click on the checkbox selects the row and does not follow the row link.
