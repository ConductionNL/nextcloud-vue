# Stat-grid cell conditions reuse the grid's read

## Why

learniq's Today page sends `GET /apps/learniq/api/today/counts` twice per load (measured 25 Dec 2026, ConductionNL/nextcloud-vue#3676). The `today-role-tiles` stat grid reads that url for its own `visibleWhen` and its `endpointSource`, which already share one GET. Its gated cells then run their own conditions on the same url after the grid mounts. By then the first read has settled, and a settled condition read is forgotten, so the cells send a second GET.

## What changes

- A stat grid hands its own `endpointSource` read (a GET without params) to the conditions of its gated cells that name the same url. The conditions read the answer the figures draw from, through the shared endpoint-source cache, instead of sending their own GET.
- Nothing changes for any other condition: the global rule "a settled condition read is forgotten" stays, so a condition elsewhere never serves an older answer than before.

## Impact

- `src/components/CnStatGridWidget/CnStatGridWidget.vue`: `evaluate()` passes `remoteReads` with the grid's read; new method `gridReads()`.
- Spec `stat-grid-widget`: one added requirement.
- A gated cell's condition is now as fresh as the figures it gates: the endpoint-source cache TTL (5 minutes) or the last refresh of the grid's read, whichever is newer.
