# Tasks: record-list-pill-variant-when

- [x] 1.1 Tests (red first): `tests/components/CnRecordListWidgetPillVariantWhen.spec.js`, `tests/css/lookBoardSidePillGap.spec.js`.
- [x] 1.2 `pill.variantWhen`; side aside gap 8px in the board look.
- [x] 1.3 dossiq: `variantWhen` on the party pages' case pills.
  - Settled in dossiq without it (5 Dec, or-07, overflow): dossiq development 1c15de62 colours the Zaken pill on ContactDetail and OrganisationDetail by the status type's own colour (`colorField: status.colour`), which is how its spec reads (party-pages "A case pill takes its status type's colour": Besluitvorming teal, Afgehandeld green) and `tests/vitest/partyCasesFinalGreen.spec.js` asserts `variantWhen` stays unset there. Adding the rule was tried and dropped: it would override a status type's colour. `variantWhen` stays available for a list whose rows carry no colour.
