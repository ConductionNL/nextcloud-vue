# Tasks: settings-reads-seeded-from-the-page

- [x] `seedSettingsReads(answers)` in `src/utils/sharedSettingsRead.js`; `sharedSettingsRead` serves the first non-fresh read of a seeded URL from it, once; `fresh` drops an unused seed
- [x] Export `seedSettingsReads` from the package entry
- [x] Docs: `docs/utilities/shared-settings-read.md`
- [x] Tests: `tests/utils/sharedSettingsRead.spec.js` (seed cases), `tests/components/CnSettingsFieldsSectionSharedReads.spec.js` (a seeded section sends no GET)
- [x] Live re-measure of dossiq #system / #advanced against the settings floor once dossiq seeds its reads (dossiq admin-settings-tabs 2.3)
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14 on php -S, dossiq development 895d89ba locking 2.312.0-dev.23, which seeds its reads from `lib/Settings/AdminSettingsReads.php`): full loads of `/settings/admin/dossiq#system` and `#advanced`, cold and warm. No URL is read twice. None of the seeded URLs (`/api/settings`, `/api/settings/*`, `/api/ai/settings`, `/api/store/settings`) goes out. #system sends 7 API requests (4 OpenRegister reads plus the 3 the floor also sends). #advanced sends 6 (`/api/zgw-mappings` and OpenRegister's search-index settings beyond the floor). Network-idle times: floor (theming) 1748 / 1669 ms, #system 2131 / 1935 ms, #advanced 1967 / 3080 ms (cold / warm). php -S times are not the reference stack, so the speed budget itself stays with gate 124. Switching from #system to #advanced in the same page reads `/api/settings` once more: a seed is served once, by design.
