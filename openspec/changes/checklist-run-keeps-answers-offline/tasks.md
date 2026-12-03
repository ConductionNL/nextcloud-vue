# Tasks: checklist-run-keeps-answers-offline

### Task 1: A run keeps its answers on the device while there is no connection
- **spec_ref**: `openspec/changes/checklist-run-keeps-answers-offline/specs/checklist-run-widget/spec.md#requirement-a-run-keeps-its-answers-on-the-device-while-there-is-no-connection`
- **files**: `src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue`, `docs/components/cn-checklist-run-widget.md`
- [x] Implement: `keepOffline`, the kept line, local storage per run, save on `online`, a finish that waits, restore on load
- [x] Test: `tests/components/CnChecklistRunWidgetKeepOffline.spec.js`
- [x] Photos through a reload: `keptPhotos.js` (IndexedDB, one record per run); test in the same spec
- [ ] Live: dossiq's Field inspection page with the connection cut (dossiq sets `keepOffline` on its checklist-run widget once released)
