## 1. Widget

- [x] 1.1 `startAt: "firstOpen"` in CnChecklistRunWidget, positioned once per source key (test: tests/components/CnChecklistRunWidget.spec.js, red before)
- [x] 1.2 Document the key in docs/components/cn-checklist-run-widget.md
- [x] 1.3 dossiq sets it on the DqInspectie middle frame once released
  - Settled another way (5 Dec, or-07, overflow): the later change checklist-run-resumes-at-last-answer (archived, specs/checklist-run-resumes-at-last-answer) added `startAt: "lastAnswered"`, and dossiq development 44139cde sets that on the DqInspectie checklist run (`src/manifest.d/72-field-inspection.json`, `checklist-run`). `firstOpen` stays available for a run that should open at its first unanswered question.
