## 1. Widget

- [x] 1.1 `startAt: "lastAnswered"` in CnChecklistRunWidget (test: tests/components/CnChecklistRunWidgetResume.spec.js, red before)
- [x] 1.2 A `{ whenAnswer }` question answered otherwise and without a photo shows no photo control (same test)
- [x] 1.3 Note label 14px semibold (same test)
- [x] 1.4 Document `lastAnswered` in docs/components/cn-checklist-run-widget.md
- [x] 1.5 dossiq sets `startAt: "lastAnswered"` on the DqInspectie middle frame
  - Checked 5 Dec (or-06): dossiq development aa1dbfa9 `src/manifest.d/72-field-inspection.json:206`: the inspection checklist frame sets `"startAt": "lastAnswered"`.
