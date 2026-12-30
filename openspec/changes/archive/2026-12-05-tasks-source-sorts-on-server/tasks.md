# Tasks: tasks-source-sorts-on-server

- [x] 1.1 Test: the tasks source maps sortable columns onto `sort`; the chosen order reaches the request and reloads; no order keeps the inbox default (`tests/components/tasksSourceSortsOnServer.spec.js`, red on development).
- [x] 1.2 `sortParam`, the `sort` option, CnIndexPage wiring.
- [x] 1.3 Live: DqTaken "Deadline" header sorts the inbox on :8080 (dossiq Tasks sortable columns + sortKey).
  - Live 5 Dec 2026 (or-x3, same stack): on Taken the list loads with `sort=dueAt`; one click on the Deadline header sends `flow-tasks?scope=all&sort=-dueAt&...` and the rows come back latest first (30 dec, 25 dec, 20 dec, ...).
