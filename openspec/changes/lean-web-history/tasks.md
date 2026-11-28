# Tasks: lean-web-history

- [x] 1. `createLeanWebHistory` in `src/utils/leanWebHistory.js`: vue-router's unload listener replaced by a scroll save from the tracked position; `destroy()` removes the new listeners too.
  - jest `tests/utils/leanWebHistory.spec.js`.
- [x] 2. `mountCnApp` builds its history with `createLeanWebHistory`.
- [x] 3. Docs page `docs/utilities/create-lean-web-history.md`.
- [ ] 4. launchpad (and other apps that call `createWebHistory` themselves) switch to it with their next nc-vue raise; measure before/after live.
