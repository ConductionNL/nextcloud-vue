# Tasks: saved-view-summary-match-field-labels

- [x] 1. viewFilterReferences reads filterLabels references with matchField
- [x] 2. CnSavedViewMenuSettings looks values up by matchField
- [x] 3. Tests
- [x] 4. Apps declare the reference in their filterLabels (dossiq Cases: caseTypeIdentifier)
  - Checked 5 Dec (or-07, overflow): dossiq development 1c15de62 `src/manifest.json` Cases `filterLabels.caseTypeIdentifier` = `{ label: "Case type", reference: { schema: "caseType", matchField: "identifier", labelField: "title" } }`.
