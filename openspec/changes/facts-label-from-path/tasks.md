# Tasks: facts-label-from-path

- [x] 1.1 Test (red first): `tests/components/CnFactsWidgetLabelPath.spec.js`.
- [x] 1.2 `labelPath` with the context rows injected.
- [x] 1.3 dossiq: caseType.handlerLabel, case-summary handler row.
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: the simple profile's `case-summary` handler row reads `labelPath: "@context.caseType.handlerLabel"` (`src/menu-layout.simple.json` line 5005).
