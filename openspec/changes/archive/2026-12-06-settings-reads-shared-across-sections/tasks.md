# Tasks: settings-reads-shared-across-sections

- [x] `src/utils/sharedSettingsRead.js`: one in-flight promise per URL, forgotten on settle; `fresh` starts a new one
- [x] CnSettingsFieldsSection `load()` reads through it; a quiet reload passes `fresh`
- [x] Export `sharedSettingsRead` from the package entry
- [x] Tests: `tests/utils/sharedSettingsRead.spec.js`, `tests/components/CnSettingsFieldsSectionSharedReads.spec.js`
- [x] Live re-measure of dossiq #system / #advanced against the settings floor once dossiq takes the release (PERF-HANDOFF)
  - 6 Dec 2026 (or-x5, Nextcloud 34.0.6 + PostgreSQL 16.14 on php -S, dossiq development 895d89ba locking 2.312.0-dev.23, which seeds its reads from `lib/Settings/AdminSettingsReads.php`): full loads of `/settings/admin/dossiq#system` and `#advanced`, cold and warm. No URL is read twice. None of the seeded URLs (`/api/settings`, `/api/settings/*`, `/api/ai/settings`, `/api/store/settings`) goes out. #system sends 7 API requests (4 OpenRegister reads plus the 3 the floor also sends). #advanced sends 6 (`/api/zgw-mappings` and OpenRegister's search-index settings beyond the floor). Network-idle times: floor (theming) 1748 / 1669 ms, #system 2131 / 1935 ms, #advanced 1967 / 3080 ms (cold / warm). php -S times are not the reference stack, so the speed budget itself stays with gate 124. Switching from #system to #advanced in the same page reads `/api/settings` once more: a seed is served once, by design.
