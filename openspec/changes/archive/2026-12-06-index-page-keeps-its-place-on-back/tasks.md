# Tasks: index-page-keeps-its-place-on-back

- [x] 1. `listScrollMemory.js` (scrollerOf, remember/recall, arrivedByHistoryStep, restoreListScroll).
- [x] 2. CnIndexPage `startScrollMemory` / `keepScrollForBack`.
- [x] 3. `tests/components/CnIndexPageScrollMemory.spec.js`.
- [x] 4. Live: dossiq case-page-and-list-as-a-place REQ-CPL-01 list-position tests green after the raise.
  - 6 Dec 2026 (larpinq overflow, NC 34 + PostgreSQL 16, OpenRegister main c78d230f, dossiq development 46cf0e5a locking 2.312.0-dev.23, Zuiddrecht set): `tests/e2e/case-page-and-list-as-a-place.spec.ts` against this stack: 8 passed, 1 skipped (REQ-CPL-02 'a handler walks a filtered queue', skipped by the spec itself), 0 failed; the REQ-CPL-01 list-position tests 'the queue does not scroll back to the top' and 'closing the case leaves the list where it was' passed.
