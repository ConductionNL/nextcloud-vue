---
kind: code
---

# Proposal: step-progress

## Summary

A list of cases and a case header both want to say where a case stands in its process: "Step 4 of 5" with a dot per
step (KvK boards DqWerkvoorraad, DqZaakEenmanszaak, DqZaakJaarrekening). No cell or header token shows a status's
position in its type today. And the stages widget cannot draw a step that was missed: a deadline that passed or a step
the case skipped, such as an annual account that was never filed ("Deponering: niet ontvangen").

Pages are manifest configuration over abstract widgets (Ruben, 11 Oct 2026). So this is one generic capability, step
progress, named by what it does and configured per list and per page:

- a `CnStepProgress` component: a label and a row of small straight dots, done, current, missed or todo;
- a built-in table cell `widget: "steps"` and a detail header chip `format: "steps"` that both render it;
- a header chip may carry `visibleWhen`, so a page can show the chip for some kinds of record only;
- a `missed` state in the stages widget (bars, dots and list).

## Scope

nextcloud-vue only: `src/utils/stepProgress.js`, `src/components/CnStepProgress/`, CnCellRenderer, CnDetailHeaderChips,
CnDetailPage (chip `visibleWhen`), CnStagesWidget and stagesModel, CnTimelineStages, the v2 manifest schema, l10n
(en, nl), docs and unit tests. Opt-in everywhere: a page that configures nothing renders as before.

## Not in scope

Which steps a case type has and where a case stands is the app's data; dossiq wires the column and the chip in its own
change.
