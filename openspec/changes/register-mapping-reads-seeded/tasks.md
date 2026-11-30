# Tasks: register-mapping-reads-seeded

- [x] `CnRegisterMapping` reads registers and schemas (and the expanded-register fallback) through `sharedSettingsRead`
- [x] Tests: `tests/components/CnRegisterMappingSeededReads.spec.js` (seeded: no GET; unseeded: GETs; refused; 404 fallback)
- [ ] Live re-measure of dossiq #system once dossiq seeds these reads (dossiq admin-settings-tabs 2.3)
