# Tasks: display-names-remembered-per-tab

- [x] 1. `src/utils/rememberedNames.js`: tab memory of found display names, per signed-in user, five minutes, 500 names, fails soft.
- [x] 2. User lookups (`resolveNextcloudUser`, `primeNextcloudUser`, `userDisplayName`, `primeUserDisplayName`) and group lookups (`groupDisplayName`, `loadGroupDisplayName`, `primeGroupDisplayName`) read and fill it.
- [x] 3. `tests/utils/rememberedNames.spec.js`: expiry, fallback ids not kept, per user, broken storage, a user and a group named on the next load without a request.
- [x] 4. Live re-measure of dossiq Cases (reference stack, warm reloads) once released and raised in dossiq, together with nextcloud-vue#2514 (the colour half of the same wave).
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14 on php -S, dossiq development 895d89ba locking 2.312.0-dev.23; request counts, not timings): dossiq Cases with a case assigned to a user and a group makes two name lookups on the first load (`core/autocomplete` for the user and for the group) and none on two warm reloads, while the user's display name still shows. Archive after nextcloud-vue#3051: this change's delta updates `detail-page-record-read`, which that PR creates.
