# Tasks: lean-web-history

- [x] 1. `createLeanWebHistory` in `src/utils/leanWebHistory.js`: vue-router's unload listener replaced by a scroll save from the tracked position; `destroy()` removes the new listeners too.
  - jest `tests/utils/leanWebHistory.spec.js`.
- [x] 2. `mountCnApp` builds its history with `createLeanWebHistory`.
- [x] 3. Docs page `docs/utilities/create-lean-web-history.md`.
- [ ] 4. launchpad (and other apps that call `createWebHistory` themselves) switch to it with their next nc-vue raise; measure before/after live.
  - pipelinq switched (pipelinq#4675, 6 Dec 2026, pipelinq overflow lane; main.js only, portal.js does not import nextcloud-vue): Chrome trace of a real navigation from pipelinq Dashboard/Leads to the Nextcloud dashboard, 6 rounds, NC34 + PostgreSQL 16, 2.312.0-dev.22: the visibilitychange handler took 18.5-25.7 ms of forced layout in 5 of 6 rounds before, 0.20-0.50 ms with no layout in 6 of 6 after. Left: launchpad.
