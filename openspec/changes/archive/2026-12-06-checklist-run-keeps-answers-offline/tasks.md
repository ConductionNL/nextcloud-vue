# Tasks: checklist-run-keeps-answers-offline

### Task 1: A run keeps its answers on the device while there is no connection
- **spec_ref**: `openspec/changes/checklist-run-keeps-answers-offline/specs/checklist-run-widget/spec.md#requirement-a-run-keeps-its-answers-on-the-device-while-there-is-no-connection`
- **files**: `src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue`, `docs/components/cn-checklist-run-widget.md`
- [x] Implement: `keepOffline`, the kept line, local storage per run, save on `online`, a finish that waits, restore on load
- [x] Test: `tests/components/CnChecklistRunWidgetKeepOffline.spec.js`
- [x] Photos through a reload: `keptPhotos.js` (IndexedDB, one record per run); test in the same spec
- [x] Live: dossiq's Field inspection page with the connection cut (dossiq sets `keepOffline` on its checklist-run widget once released)
  - Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, dossiq development c8425a1c (`keepOffline: true` on FieldInspection), nextcloud-vue 2.312.0-dev.23, user language nl: a run in execution, browser offline, both questions answered Ja and Afronden pressed: the run reads "Bewaard op dit apparaat. Verstuurd zodra de verbinding terug is." and "De checklist wordt afgerond zodra de verbinding terug is.", no error. Back online: "Je antwoorden zijn verstuurd.", the kept line gone, and the run's `responses` hold q1 and q2 (`ja`) on the server. dossiq declares no `finishAction`, so the finish itself writes nothing on this page.
