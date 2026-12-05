# Tasks: linked-leaf-noun-from-host

- [x] 1.1 `{ id, noun }` integration leaves: mounted as the bare id, the host's translated noun in place of the reported one (`src/components/CnLinkedWidget/CnLinkedWidget.vue`, `tests/components/CnLinkedWidgetLeafNoun.spec.js`)
- [x] 1.2 dossiq names the finance leaf "fees and payments" on the case's Gekoppeld card
  - 5 Dec 2026 (dossiq-3, overflow): on dossiq development 7010dfae: both Gekoppeld cards (`case-linked`, `src/manifest.json` line 3561; `side-linked`, `src/menu-layout.simple.json` line 1525) name the finance leaf `{ "id": "shillinq-financial-documents-panel", "noun": "fees and payments" }`.
