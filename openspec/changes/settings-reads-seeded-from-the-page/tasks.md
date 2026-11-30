# Tasks: settings-reads-seeded-from-the-page

- [x] `seedSettingsReads(answers)` in `src/utils/sharedSettingsRead.js`; `sharedSettingsRead` serves the first non-fresh read of a seeded URL from it, once; `fresh` drops an unused seed
- [x] Export `seedSettingsReads` from the package entry
- [x] Docs: `docs/utilities/shared-settings-read.md`
- [x] Tests: `tests/utils/sharedSettingsRead.spec.js` (seed cases), `tests/components/CnSettingsFieldsSectionSharedReads.spec.js` (a seeded section sends no GET)
- [ ] Live re-measure of dossiq #system / #advanced against the settings floor once dossiq seeds its reads (dossiq admin-settings-tabs 2.3)
