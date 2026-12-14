# Tasks

- [x] 1.1 `rememberEndpointResponse(url, body)` in `composables/useEndpointSource.js`; never replaces a cached or running read.
- [x] 1.2 `utils/visibleWhen.js`: a settled endpoint condition read is remembered there.
- [x] 2.1 `tests/utils/visibleWhenServesEndpointSource.spec.js`.
- [x] 2.2 Live before/after on the sandbox reference stack (pipelinq My work), in the PR body.
  - Live 6 Dec 2026 (app lane pipelinq overflow), NC 34.0.6 + PostgreSQL 16 (php -S), OpenRegister main 4c3b8a1b, pipelinq development 6bd0e15a with demo seed, admin user (scopes mine + organisation). Both sides built from nextcloud-vue development 69de2776; before = the same tree with #2565, #2567 and #2761 reverted. Five warm loads of /apps/pipelinq/my-work each, Playwright request log + CDP CPU profile (100 us sampling). Isolated by a third build reverting only #2567: `GET my-work/team` 2 -> 1 per load (condition read now serves the scope filter's options), and the answer-today and waiting-on-me worklists no longer read a second time; app API requests 21 -> 18, last API request start 2283 -> 2169 ms (averages).
