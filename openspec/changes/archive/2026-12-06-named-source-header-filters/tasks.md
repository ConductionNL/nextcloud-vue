# Tasks: named-source-header-filters

- [x] 1.1 Test (red first): on the tasks source, the Status, Priority, Deadline and Subject (filterField objectUuid) headers carry a funnel, Task and Handler do not; choosing a state writes the sidebar's `state` filter; a deadline range is written as `dueAt: { from, to }` and the month default shows the Deadline funnel active.
- [x] 1.2 CnDataTable `filterSchema`.
- [x] 1.3 CnIndexPage wiring for `headerFilters: "searchFields"`.
- [x] 1.4 tasks source `headerFilters: "searchFields"`.
- [x] 1.5 dossiq: Tasks columns `filterField` (subjectLabel → objectUuid, priorityLabel → priority).
  - found shipped (or-12, 5 Dec): dossiq development `src/menu-layout.simple.json` Tasks columns `subjectLabel` `filterField: objectUuid`, `priorityLabel` `filterField: priority`
- [x] 1.6 Live: DqTaken header funnels on :8080.
  - 6 Dec 2026 (or-x3, live NC 34 + PostgreSQL 16, OpenRegister main, dossiq development on nc-vue 2.312.0-dev.23, voorbeeldzaken + demo seed): Onderwerp, Status, Prioriteit and Deadline carry a funnel, Taak and Behandelaar none. Prioriteit High asked the inbox with `priority=high` (12 rows); an Onderwerp case asked it with `objectUuid=<case uuid>`.
- [x] 1.7 The funnel's choices read in the reader's language: the Prioriteit funnel offered Low / Normal / High / Urgent on the Dutch page, because the header filter took the manifest's field as written. `headerFilterSchema` now passes `title` and `enumLabels` through the host's translate (`tests/components/CnIndexPageNamedHeaderFilters.spec.js`, red without the fix).
