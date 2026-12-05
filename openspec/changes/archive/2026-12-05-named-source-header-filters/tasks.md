# Tasks: named-source-header-filters

- [x] 1.1 Test (red first): on the tasks source, the Status, Priority, Deadline and Subject (filterField objectUuid) headers carry a funnel, Task and Handler do not; choosing a state writes the sidebar's `state` filter; a deadline range is written as `dueAt: { from, to }` and the month default shows the Deadline funnel active.
- [x] 1.2 CnDataTable `filterSchema`.
- [x] 1.3 CnIndexPage wiring for `headerFilters: "searchFields"`.
- [x] 1.4 tasks source `headerFilters: "searchFields"`.
- [x] 1.5 dossiq: Tasks columns `filterField` (subjectLabel → objectUuid, priorityLabel → priority).
  - found shipped (or-12, 5 Dec): dossiq development `src/menu-layout.simple.json` Tasks columns `subjectLabel` `filterField: objectUuid`, `priorityLabel` `filterField: priority`
- [x] 1.6 Live: DqTaken header funnels on :8080.
  - 5 Dec 2026 (larpinq overflow, same stack): as pieter, Tasks: the Subject, Status, Priority and Deadline headers carry a funnel; Task and Case handler do not; the month default shows as the active chip "Due by: 1 through December 31".
