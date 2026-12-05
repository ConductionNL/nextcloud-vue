# Tasks

- [x] CnLinkedWidget renders summaries; registered as the content-only `linked` type and exported
- [x] `{things}: nothing linked` in en and nl
- [x] Spec: tests/components/CnLinkedWidget.spec.js
- [ ] Leaves report `onSummary` (planninq, shillinq, filinq, decidiq, portaliq, integriq)
- [x] dossiq places the card in the case side column (DqZaak "Gekoppeld")
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae. The simple profile puts `side-linked` (`type: "linked"`, leaves filinq-documents, pipelinq-requests, shillinq-financial-documents-panel, shillinq-contracts-panel, planninq-projects) in the case side column (`src/menu-layout.simple.json` line 1516). The full profile has no side column, so it puts the same card in the grid as `case-linked` (`src/manifest.json` line 3555).
