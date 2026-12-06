# Proposal: detail-page-record-read-once

## Why

A live waterfall of the dossiq case page (28 Nov 2026, sandbox NC 34 + MariaDB, OpenRegister main, dossiq development on nextcloud-vue 2.249.0, Zuiddrecht example set, user pieter, Woo case) still shows three duplicate reads per open after `visible-when-reads-shared-in-flight`:

- `objects/dossiq/case/{id}` twice. `CnPageRenderer.loadDetailObject` reads the record when the route resolves, to warm the store. `CnDetailPage.fetchObjectIfNeeded` reads it again from `mounted()`, about 640 ms later, after the first read has settled, so the in-flight dedupe cannot join them.
- Both of those reads go out without `_extend[]`. The live-updates plugin wraps `fetchObject` as `dedupedFetchObject(type, id)` and drops the third argument, so a page that asks for `@self.can` (the Follow toggle, `permissions: true`) never receives it while live updates are on.
- `core/autocomplete/get?search=<uid>` twice. The header meta line (`userDisplayName`) and a data card (`resolvePersonLabels`) resolve the same user at the same moment, each on its own.

## What changes

- `src/utils/detailWarmRead.js`: the renderer remembers its read per store, type, id and `_extend[]` values; the detail page's first read takes it, once, within 10 s of the read starting. Every later read (refresh, save, live event) asks the server as before.
- `src/store/plugins/liveUpdates.js`: `dedupedFetchObject` passes the read options through and keys its dedupe on the `_extend[]` values too.
- `src/utils/userAutocomplete.js`: `resolveNextcloudUser` shares a lookup of the same uid while it runs; once it settles the uid is forgotten.

## Rollback

Revert the commit: the detail page reads its record a second time and the dedupe wrapper drops `_extend[]` again.
