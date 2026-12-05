---
kind: code
---

# Proposal: detail-ref-label-from-row

## Summary

A dossiq case page read its case type twice in the same task: CnDetailPage's `visibilityContext` read the whole record (`GET objects/dossiq/caseType/<id>`) and its `resolve` header pill asked for the same record's title (`GET objects/dossiq/caseType?_ids=<id>&_fields=title`). On the sandbox reference stack each read took 115-665 ms in the boot burst. The object store already lets a label lookup reuse a whole row that an options read is fetching (`knownRow`, `knownRowsSettled`). The detail page's single-object read now joins that: `useObjectStore.trackWholeRowRead(read)` announces it while it runs and remembers its row, and `fetchVisibilityRows` hands each read to it. The pill's lookup waits for the read and takes the title from its row.

## Scope

- `src/store/useObjectStore.js`: `trackWholeRowRead`.
- `src/utils/detailWidgetVisibility.js`: `fetchVisibilityRows(refs, cache, track)`.
- `src/components/CnDetailPage/CnDetailPage.vue`: `refreshVisibilityRows` passes the store's tracker.
- No schema change and no manifest change.
