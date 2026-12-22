# Tasks

- [x] 1.1 `store/useObjectStore.js` `registerObjectType`: keys added in place, no per-type map copies.
- [x] 2.1 `tests/store/useObjectStoreRegisterInPlace.spec.js`: same initial state, maps kept (70 types), readers update, re-register resets.
- [x] 2.2 Main-thread profile before/after on the sandbox reference stack (pipelinq), in the PR body.
  - Live 6 Dec 2026 (app lane pipelinq overflow), NC 34.0.6 + PostgreSQL 16 (php -S), OpenRegister main 4c3b8a1b, pipelinq development 6bd0e15a with demo seed, admin user (scopes mine + organisation). Both sides built from nextcloud-vue development 69de2776; before = the same tree with #2565, #2567 and #2761 reverted. Five warm loads of /apps/pipelinq/my-work each, Playwright request log + CDP CPU profile (100 us sampling). Main thread inside `registerObjectType` (inclusive, per load): before 43.0 / 22.6 / 23.7 / 22.7 / 21.8 ms (avg 26.8), after 3.1 / 2.4 / 2.0 / 2.9 / 2.8 ms (avg 2.6).
