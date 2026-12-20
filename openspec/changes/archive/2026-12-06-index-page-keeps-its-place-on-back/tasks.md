# Tasks: index-page-keeps-its-place-on-back

- [x] 1. `listScrollMemory.js` (scrollerOf, remember/recall, arrivedByHistoryStep, restoreListScroll).
- [x] 2. CnIndexPage `startScrollMemory` / `keepScrollForBack`.
- [x] 3. `tests/components/CnIndexPageScrollMemory.spec.js`.
- [x] 4. Live: dossiq case-page-and-list-as-a-place REQ-CPL-01 list-position tests green after the raise.
  - Run 6 Dec 2026 (pipelinq overflow lane) on a disposable NC 34.0.6 + PostgreSQL 16 instance, OpenRegister main, dossiq development c7734745 (nextcloud-vue 2.312.0-dev.23, which carries `listScrollMemory`): `tests/e2e/case-page-and-list-as-a-place.spec.ts`, 8 passed, 1 skipped (the REQ-CPL-02 filtered-queue `test.fixme`, unrelated). The three REQ-CPL-01 tests are green: the queue does not scroll back to the top, closing the case leaves the list where it was, the open tab is in the address.
