---
kind: code
---

# Proposal: related-record-read-once

## Summary

A detail page draws several data cards over one record, and every card read the records its relation fields point at by itself. Measured on the dossiq case page: the case type was read five times by the data cards on open (seven with the visibility check and the store). The cards now share one read per related record while a page opens.

## Scope

- `src/utils/readRelatedOnce.js` (new), `src/components/CnObjectDataWidget/CnObjectDataWidget.vue` (`resolveRelations`), `tests/utils/readRelatedOnce.spec.js`, `tests/components/CnObjectDataWidgetRelationReadOnce.spec.js`.

## Out of scope

- The object store's own read of the record a page shows; it has its own cache.

Round 2: the visibility rows (`src/utils/detailWidgetVisibility.js`) share the same read, keyed by `register/schema/id`.

Round 3: a facts widget whose `source` reads a record by register, schema and id (`CnFactsWidget.readSource`) shares the same read. Measured live on the dossiq case page (29 Nov 2026, Woo case, warm): the case type was read twice on open, by the visibility rows and by the case type tile; it is now read once.

