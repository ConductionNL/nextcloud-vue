## 1. Widget

- [x] 1.1 `startAt: "lastAnswered"` in CnChecklistRunWidget (test: tests/components/CnChecklistRunWidgetResume.spec.js, red before)
- [x] 1.2 A `{ whenAnswer }` question answered otherwise and without a photo shows no photo control (same test)
- [x] 1.3 Note label 14px semibold (same test)
- [x] 1.4 Document `lastAnswered` in docs/components/cn-checklist-run-widget.md
- [x] 1.5 dossiq sets `startAt: "lastAnswered"` on the DqInspectie middle frame
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: the field-inspection checklist run sets `startAt: "lastAnswered"` (`src/manifest.d/72-field-inspection.json` line 206).
