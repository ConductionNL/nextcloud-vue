# Tasks: named-source-header-filters

- [x] 1.1 Test (red first): on the tasks source, the Status, Priority, Deadline and Subject (filterField objectUuid) headers carry a funnel, Task and Handler do not; choosing a state writes the sidebar's `state` filter; a deadline range is written as `dueAt: { from, to }` and the month default shows the Deadline funnel active.
- [x] 1.2 CnDataTable `filterSchema`.
- [x] 1.3 CnIndexPage wiring for `headerFilters: "searchFields"`.
- [x] 1.4 tasks source `headerFilters: "searchFields"`.
- [x] 1.5 dossiq: Tasks columns `filterField` (subjectLabel → objectUuid, priorityLabel → priority).
  - found shipped (or-12, 5 Dec): dossiq development `src/menu-layout.simple.json` Tasks columns `subjectLabel` `filterField: objectUuid`, `priorityLabel` `filterField: priority`
- [x] 1.6 Live: DqTaken header funnels on :8080.
  - Live 6 Dec 2026 (NC 34 + PostgreSQL 16, OpenRegister main 432d7f24, dossiq development 895d89ba locking 2.312.0-dev.23, demo seed; pipelinq lane overflow): DqTaken's headers Onderwerp, Status, Prioriteit and Deadline carry a funnel. Prioriteit > High > Toepassen asks `flow-tasks?...&priority=high` and leaves 4 rows, all Hoog; Onderwerp > Kappen van vier essen Parkweg asks `...&objectUuid=b0795f12-...` and leaves that case's 2 tasks. Seen on the way, not this change's: the priority funnel lists its options as Low, Normal, High, Urgent on a Dutch page.
