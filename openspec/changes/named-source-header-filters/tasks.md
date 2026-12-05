# Tasks: named-source-header-filters

- [x] 1.1 Test (red first): on the tasks source, the Status, Priority, Deadline and Subject (filterField objectUuid) headers carry a funnel, Task and Handler do not; choosing a state writes the sidebar's `state` filter; a deadline range is written as `dueAt: { from, to }` and the month default shows the Deadline funnel active.
- [x] 1.2 CnDataTable `filterSchema`.
- [x] 1.3 CnIndexPage wiring for `headerFilters: "searchFields"`.
- [x] 1.4 tasks source `headerFilters: "searchFields"`.
- [x] 1.5 dossiq: Tasks columns `filterField` (subjectLabel → objectUuid, priorityLabel → priority).
  - 5 Dec 2026 (dossiq-3, overflow): built on the tasks source's own columns, not in dossiq. dossiq's Tasks page declares no `columns` on purpose (its `_sourceNote`: copying the source's columns would be a divergent copy), so the source carries `filterField` on Subject (objectUuid), State (state), Priority (priority) and Due (dueAt). `CnIndexPageNamedHeaderFilters.spec.js` gains a page with no columns of its own: red on development, green here; composables + CnIndexPage suites 298/298.
- [ ] 1.6 Live: DqTaken header funnels on :8080.
