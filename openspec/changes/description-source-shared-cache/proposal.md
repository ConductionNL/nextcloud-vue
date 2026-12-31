# A dashboard's description reads through the widgets' shared endpoint cache

## Why

A dashboard's `descriptionSource` read went through its own axios call. When the header sentence and a widget come from the same endpoint, the page asked for it twice. Pipelinq's My work wants its header sentence from the grouped worklist read that its lists and week tiles already share (ConductionNL/pipelinq#5616), and that needs the description to share the request too.

## What changes

- `CnDashboardPage` reads `descriptionSource` through `fetchSharedResponse`, the cache widgets' `endpointSource` reads use. A widget GET of the same url without params is served from the description's read, or the description joins a widget read that started first.
- A description refresh reads past the cache (`force`), so the fresh answer also replaces the cached one for widgets.
- No manifest or prop changes.

## Impact

- `src/components/CnDashboardPage/CnDashboardPage.vue`
- Spec: `dashboard-description-source`
- Story: ConductionNL/nextcloud-vue#3718
