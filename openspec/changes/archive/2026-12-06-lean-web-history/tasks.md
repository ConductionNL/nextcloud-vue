# Tasks: lean-web-history

- [x] 1. `createLeanWebHistory` in `src/utils/leanWebHistory.js`: vue-router's unload listener replaced by a scroll save from the tracked position; `destroy()` removes the new listeners too.
  - jest `tests/utils/leanWebHistory.spec.js`.
- [x] 2. `mountCnApp` builds its history with `createLeanWebHistory`.
- [x] 3. Docs page `docs/utilities/create-lean-web-history.md`.
- [x] 4. launchpad (and other apps that call `createWebHistory` themselves) switch to it with their next nc-vue raise; measure before/after live.
  - pipelinq switched (pipelinq#4675, 6 Dec 2026, pipelinq overflow lane; main.js only, portal.js does not import nextcloud-vue): Chrome trace of a real navigation from pipelinq Dashboard/Leads to the Nextcloud dashboard, 6 rounds, NC34 + PostgreSQL 16, 2.312.0-dev.22: the visibilitychange handler took 18.5-25.7 ms of forced layout in 5 of 6 rounds before, 0.20-0.50 ms with no layout in 6 of 6 after. Left: launchpad.
  - launchpad measured and the rest of the fleet switched (6 Dec 2026, pipelinq overflow lane). launchpad was already on it (launchpad#2527). Chrome trace of a real navigation from launchpad to the Nextcloud dashboard, 6 rounds each, NC 34.0.6 + PostgreSQL 16, launchpad development 97f758f (nextcloud-vue 2.312.0-dev.30), the same commit built twice: with vue-router's `createWebHistory` the visibilitychange handler took 16.4-27.0 ms, of which 15.8-24.4 ms forced layout, in 6 of 6 rounds; with `createLeanWebHistory` 0.27-0.59 ms and no layout in 6 of 6.
  - Every other fleet app that built `createWebHistory` itself now goes through `createLeanWebHistory`: openregister#13234, integriq#4393, portaliq#3844, opencatalogi#3590, buildiq#2113 (main and builder entries), decidiq#2729, humaniq#1438, learniq#3154, planninq#1472, shillinq#3635, stackiq#2444 (hermiq, keepiq, dossiq and pipelinq already did). The boot tests that mock nextcloud-vue gained the export; the oldest lock in the fleet, 2.270.0, exports it.
