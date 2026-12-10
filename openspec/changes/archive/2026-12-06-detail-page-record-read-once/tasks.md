# Tasks: detail-page-record-read-once

- [x] 1. `detailWarmRead.js` (remember, take once, same store/type/id/extend, 10 s); `CnPageRenderer.loadDetailObject` remembers, `CnDetailPage.fetchObjectIfNeeded` takes.
  - jest `tests/utils/detailWarmRead.spec.js`.
- [x] 2. `dedupedFetchObject` passes the read options and keys on `_extend[]`.
  - jest `tests/store/plugins/liveUpdatesReadOptions.spec.js`.
- [x] 3. `resolveNextcloudUser` shares a running lookup of the same uid.
  - jest `tests/utils/userAutocompleteInFlight.spec.js`.
- [x] 4. Raise `@conduction/nextcloud-vue` in dossiq and count the case page's requests before and after (live).
  - Live 6 Dec 2026 (app lane pipelinq overflow), NC 34.0.6 + PostgreSQL 16 (php -S), OpenRegister main 4c3b8a1b, dossiq development fdafd835 with `occ dossiq:demo:seed`, case 2026-4833 'Aanbouw Beethovenlaan 8' (/apps/dossiq/cases/5af61673-...). Both sides built from nextcloud-vue development 69de2776; before = the same tree with #2448 and #2464 reverted and CnDetailPage's first record read back on `store.fetchObject` (the #2456 hand-off off). Five warm loads per build, Playwright request log, identical on every load: 48 -> 43 API requests, repeated urls 6 -> 2. This change: `objects/dossiq/case/{id}?_extend[]=@self.can` 2 -> 1 (CnDetailPage takes the renderer's read).
