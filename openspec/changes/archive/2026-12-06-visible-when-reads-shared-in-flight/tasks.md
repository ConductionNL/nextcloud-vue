# Tasks: visible-when-reads-shared-in-flight

- [x] 1. `inFlightRead` in `src/utils/visibleWhen.js`: one GET per url while it runs; forgotten when it settles, refused or not.
  - jest `tests/utils/visibleWhenInFlightShare.spec.js`.
- [x] 2. Raise `@conduction/nextcloud-vue` in dossiq and count the case page's requests before and after (live).
  - Live 6 Dec 2026 (app lane pipelinq overflow), NC 34.0.6 + PostgreSQL 16 (php -S), OpenRegister main 4c3b8a1b, dossiq development fdafd835 with `occ dossiq:demo:seed`, case 2026-4833 'Aanbouw Beethovenlaan 8' (/apps/dossiq/cases/5af61673-...). Both sides built from nextcloud-vue development 69de2776; before = the same tree with #2448 and #2464 reverted and CnDetailPage's first record read back on `store.fetchObject` (the #2456 hand-off off). Five warm loads per build, Playwright request log, identical on every load: 48 -> 43 API requests, repeated urls 6 -> 2. This change: the `visibleWhen` endpoint conditions on the case page share their running read: `case-types/{id}/terms` 3 -> 1 and `cases/{id}/completeness` 2 -> 1.
