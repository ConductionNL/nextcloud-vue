# Tasks: body-tabs-in-the-address

- [x] 1. CnDetailPage provides `cnDetailTabAddress`; the sidebar leaves `_tab` to a body strip that claims it (`bodyTabsOwnAddress`).
- [x] 2. CnTabsWidget opens, writes and follows `_tab` (`keepsTabInAddress`, `addressTab`, `chooseTab`).
- [x] 3. `tests/components/CnTabsWidgetTabInAddress.spec.js`.
- [x] 4. Live: dossiq case-page-and-list-as-a-place "the open tab is in the address" green after the raise.
  - 6 Dec 2026 (larpinq overflow, NC 34 + PostgreSQL 16, OpenRegister main c78d230f, dossiq development 46cf0e5a locking 2.312.0-dev.23, Zuiddrecht set): `tests/e2e/case-page-and-list-as-a-place.spec.ts` against this stack: 8 passed, 1 skipped (REQ-CPL-02 'a handler walks a filtered queue', skipped by the spec itself), 0 failed; 'the open tab is in the address' passed.
