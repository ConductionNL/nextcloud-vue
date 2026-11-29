# Tasks: display-names-remembered-per-tab

- [x] 1. `src/utils/rememberedNames.js`: tab memory of found display names, per signed-in user, five minutes, 500 names, fails soft.
- [x] 2. User lookups (`resolveNextcloudUser`, `primeNextcloudUser`, `userDisplayName`, `primeUserDisplayName`) and group lookups (`groupDisplayName`, `loadGroupDisplayName`, `primeGroupDisplayName`) read and fill it.
- [x] 3. `tests/utils/rememberedNames.spec.js`: expiry, fallback ids not kept, per user, broken storage, a user and a group named on the next load without a request.
- [ ] 4. Live re-measure of dossiq Cases (reference stack, warm reloads) once released and raised in dossiq, together with nextcloud-vue#2514 (the colour half of the same wave).
