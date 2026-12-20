# Tasks: tasks-source-open-first

- [x] 1.1 Test (red first): tasksSourceSortsOnServer asks `openFirst`.
- [x] 1.2 sortParam + store allowlist.
- [x] 1.3 Live with openregister #4842.
  - 5 Dec 2026 (or-06, overflow): Nextcloud 34 + openregister main 5842f3a9. Three tasks: open due 1 Dec,
    open due 10 Jan, completed due 1 Nov. `sort=dueAt` alone puts the completed one first; with
    `openFirst=true` the two open tasks come first by deadline and the completed one last, and the same
    with `sort=-dueAt&openFirst=true` (10 Jan, 1 Dec, then the completed one).
