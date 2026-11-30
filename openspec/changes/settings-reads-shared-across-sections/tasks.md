# Tasks: settings-reads-shared-across-sections

- [x] `src/utils/sharedSettingsRead.js`: one in-flight promise per URL, forgotten on settle; `fresh` starts a new one
- [x] CnSettingsFieldsSection `load()` reads through it; a quiet reload passes `fresh`
- [x] Export `sharedSettingsRead` from the package entry
- [x] Tests: `tests/utils/sharedSettingsRead.spec.js`, `tests/components/CnSettingsFieldsSectionSharedReads.spec.js`
- [ ] Live re-measure of dossiq #system / #advanced against the settings floor once dossiq takes the release (PERF-HANDOFF)
