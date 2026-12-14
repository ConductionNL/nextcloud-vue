# Tasks

- [x] 1.1 `source` on an options field list: switch, scheme picker, concepts read-only, one PATCH per choice; `tests/components/CnFieldListWidgetSource.spec.js`
- [x] 1.2 `docs/components/cn-field-list-widget.md` documents `source`
- [x] 2.1 dossiq's Keuzelijst side card (`side-case-type-choice-list`) sets `source` on `conceptScheme` (dossiq, after the next -dev release)
  - Done in ConductionNL/dossiq#8900 (55c6dd33, 7 Dec 2026, helper-learniq-1): locked 2.312.0-dev.68; `tests/vitest/caseTypePickListSource.spec.js` mounts this widget with dossiq's card (a scheme field lists its concepts, a chosen scheme saves `conceptScheme` with one PATCH).
