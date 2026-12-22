# Tasks

- [x] CnLinkedWidget renders summaries; registered as the content-only `linked` type and exported
- [x] `{things}: nothing linked` in en and nl
- [x] Spec: tests/components/CnLinkedWidget.spec.js
- [x] Leaves report `onSummary` (planninq, shillinq, filinq, decidiq, portaliq, integriq)
  - Found shipped (humaniq, overflow, 5 Dec 2026) on each app's development head: every leaf takes the `onSummary` prop
    and calls it with `{ count, noun, rows, actions }` once its read settles: planninq 7339f1c
    `src/integrations/CnProjectsWidget.vue:426`, shillinq `src/integrations/leafReport.js:150`, filinq d96aea5
    `src/integrations/leafReport.js:150`, decidiq a575167 `src/integrations/leafReport.js:149`, portaliq
    `src/integrations/leafReport.js:150`, integriq ff9929e `src/integration/leafReport.js:157`.
- [x] dossiq places the card in the case side column (DqZaak "Gekoppeld")
  - found shipped (or-12, 5 Dec): dossiq development `src/menu-layout.simple.json` side widget `side-linked` (`type: linked`, title "Linked", leaves filinq-documents, pipelinq-requests, ...) in the case side column
