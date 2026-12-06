# Tasks: body-tabs-in-the-address

- [x] 1. CnDetailPage provides `cnDetailTabAddress`; the sidebar leaves `_tab` to a body strip that claims it (`bodyTabsOwnAddress`).
- [x] 2. CnTabsWidget opens, writes and follows `_tab` (`keepsTabInAddress`, `addressTab`, `chooseTab`).
- [x] 3. `tests/components/CnTabsWidgetTabInAddress.spec.js`.
- [x] 4. Live: dossiq case-page-and-list-as-a-place "the open tab is in the address" green after the raise.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow): the steps of dossiq `case-page-and-list-as-a-place` "the open tab is in the address" replayed in Chromium (the spec's own runner pins Playwright 1.65.1, whose browser this sandbox does not carry): case 2026-4833, Bestanden opens `?_tab=case-files`; a reload opens Bestanden; Overzicht writes `?_tab=overview`; Back returns to `?_tab=case-files` with Bestanden selected.
