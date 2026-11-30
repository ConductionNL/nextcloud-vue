# Tasks: detail-page-record-read-once

- [x] 1. `detailWarmRead.js` (remember, take once, same store/type/id/extend, 10 s); `CnPageRenderer.loadDetailObject` remembers, `CnDetailPage.fetchObjectIfNeeded` takes.
  - jest `tests/utils/detailWarmRead.spec.js`.
- [x] 2. `dedupedFetchObject` passes the read options and keys on `_extend[]`.
  - jest `tests/store/plugins/liveUpdatesReadOptions.spec.js`.
- [x] 3. `resolveNextcloudUser` shares a running lookup of the same uid.
  - jest `tests/utils/userAutocompleteInFlight.spec.js`.
- [ ] 4. Raise `@conduction/nextcloud-vue` in dossiq and count the case page's requests before and after (live).
