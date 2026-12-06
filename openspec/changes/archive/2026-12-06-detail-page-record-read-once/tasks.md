# Tasks: detail-page-record-read-once

- [x] 1. `detailWarmRead.js` (remember, take once, same store/type/id/extend, 10 s); `CnPageRenderer.loadDetailObject` remembers, `CnDetailPage.fetchObjectIfNeeded` takes.
  - jest `tests/utils/detailWarmRead.spec.js`.
- [x] 2. `dedupedFetchObject` passes the read options and keys on `_extend[]`.
  - jest `tests/store/plugins/liveUpdatesReadOptions.spec.js`.
- [x] 3. `resolveNextcloudUser` shares a running lookup of the same uid.
  - jest `tests/utils/userAutocompleteInFlight.spec.js`.
- [x] 4. Raise `@conduction/nextcloud-vue` in dossiq and count the case page's requests before and after (live).
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14, OpenRegister main a7e6c7ec, dossiq development 895d89ba locking 2.312.0-dev.23): the case record is read once, `GET objects/dossiq/case/<id>?_extend[]=@self.can`, both on a full load of the case page and when the case is opened from the Cases list (7 API requests in that step, one of them the case). Before: twice and without `_extend[]` (the 28 Nov waterfall in proposal.md). The assignee is looked up once (`core/autocomplete/get?search=<uid>`, one request).
