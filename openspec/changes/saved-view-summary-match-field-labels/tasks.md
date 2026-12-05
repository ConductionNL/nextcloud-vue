# Tasks: saved-view-summary-match-field-labels

- [x] 1. viewFilterReferences reads filterLabels references with matchField
- [x] 2. CnSavedViewMenuSettings looks values up by matchField
- [x] 3. Tests
- [x] 4. Apps declare the reference in their filterLabels (dossiq Cases: caseTypeIdentifier)
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: the Cases page `filterLabels.caseTypeIdentifier` declares `reference: { schema: "caseType", matchField: "identifier", ... }` (`src/manifest.json` line 2116).
