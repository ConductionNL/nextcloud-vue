## 1. Widget

- [x] 1.1 `startAt: "firstOpen"` in CnChecklistRunWidget, positioned once per source key (test: tests/components/CnChecklistRunWidget.spec.js, red before)
- [x] 1.2 Document the key in docs/components/cn-checklist-run-widget.md
- [x] 1.3 dossiq sets it on the DqInspectie middle frame once released
  - 5 Dec 2026 (filinq, overflow): superseded by `checklist-run-resumes-at-last-answer` (archived 5 Dec): the board's middle frame stays on the page being worked on, so dossiq sets `startAt` to `"lastAnswered"` there instead. Checked on dossiq development 3c26ef01, `src/manifest.d/72-field-inspection.json:206`. `firstOpen` stays available to other hosts.
