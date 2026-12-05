# Tasks: record-list-pill-variant-when

- [x] 1.1 Tests (red first): `tests/components/CnRecordListWidgetPillVariantWhen.spec.js`, `tests/css/lookBoardSidePillGap.spec.js`.
- [x] 1.2 `pill.variantWhen`; side aside gap 8px in the board look.
- [x] 1.3 dossiq: `variantWhen` on the party pages' case pills.
  - 5 Dec 2026 (dossiq-3, overflow): superseded in dossiq. dossiq colours the party pages' case pills by the status type's own colour (`colorField: "status.colour"`, `openspec/specs/party-pages/spec.md` requirement "a case pill takes its status type's colour"; Afgehandeld is green there because its status type is), and `tests/vitest/partyCasesFinalGreen.spec.js` pins `variantWhen` as absent on ContactDetail and OrganisationDetail. Adding the isFinalStatus rule would override a decided colour, so dossiq does not set it.
