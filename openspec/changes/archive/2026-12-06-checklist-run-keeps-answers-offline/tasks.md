# Tasks: checklist-run-keeps-answers-offline

### Task 1: A run keeps its answers on the device while there is no connection
- **spec_ref**: `openspec/changes/checklist-run-keeps-answers-offline/specs/checklist-run-widget/spec.md#requirement-a-run-keeps-its-answers-on-the-device-while-there-is-no-connection`
- **files**: `src/components/CnChecklistRunWidget/CnChecklistRunWidget.vue`, `docs/components/cn-checklist-run-widget.md`
- [x] Implement: `keepOffline`, the kept line, local storage per run, save on `online`, a finish that waits, restore on load
- [x] Test: `tests/components/CnChecklistRunWidgetKeepOffline.spec.js`
- [x] Photos through a reload: `keptPhotos.js` (IndexedDB, one record per run); test in the same spec
- [x] Live: dossiq's Field inspection page with the connection cut (dossiq sets `keepOffline` on its checklist-run widget once released)
  - or-x2, 6 Dec 2026: NC 34.0.6 + PostgreSQL 16.15, OpenRegister main 629ffd83, dossiq development (`keepOffline: true` in manifest.d/72-field-inspection.json, nextcloud-vue 2.312.0-dev.23), Zuiddrecht set, Playwright Chromium as esra.demir on /field-inspection (her in-execution run, Bouwtoezicht fase 3 - Oplevering).
  - Connection cut (`context.setOffline(true)`), question 1 answered No, Next: the PATCH failed, the run shows "Kept on this device. Sent when the connection returns.", localStorage holds `cn-checklist-run|...|<run id>` with `oplevering-1: nee`, the server still says `ja`. Connection back: one PATCH, the line and the stored key are gone, the server says `oplevering-1=nee`.
  - Reload: the save PATCH aborted (`internetdisconnected`), question 2 answered No, page reloaded: the record still says `ja`, the run shows question 2 as No with the kept line. Then `online`: saved, server `oplevering-2=nee`, line gone.
  - Verified live 6 Dec 2026 (or-x3) on Nextcloud 34 + PostgreSQL 16, dossiq development c8425a1c (`keepOffline: true` on FieldInspection), nextcloud-vue 2.312.0-dev.23, user language nl: a run in execution, browser offline, both questions answered Ja and Afronden pressed: the run reads "Bewaard op dit apparaat. Verstuurd zodra de verbinding terug is." and "De checklist wordt afgerond zodra de verbinding terug is.", no error. Back online: "Je antwoorden zijn verstuurd.", the kept line gone, and the run's `responses` hold q1 and q2 (`ja`) on the server. dossiq declares no `finishAction`, so the finish itself writes nothing on this page.
