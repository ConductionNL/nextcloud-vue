# Report pages bind every widget to one aggregate endpoint

## Why

A fleet audit found 46 `type: "custom"` pages that hand-build the same report: a KPI grid, a stats block, a table, a chart, a heatmap and progress bars, all fed by one aggregate endpoint and scoped by a page-level select (nextcloud-vue#3767). `useEndpointSource` already gives widgets one shared, cached request, and the stat, delta, chart, stages and card-grid widgets use it. The table, KPI grid, stats block, progress and matrix widgets do not, and a page can only scope by a date range, so these pages stay custom.

## What changes

- `CnKpiGrid`, `CnStatsBlock`, `CnTableWidget`, `CnProgressBar` and the matrix chart (`CnDataMatrix`) take an `endpointSource` with a `responsePath`, through `useEndpointSource`, so one request serves every widget on the page.
- A page-level scope control (`select` or `segmented`, next to the existing date range) writes a `@workspace.<key>` value; endpoint sources that use the token refetch once when it changes.
- A `tabs` layout over a shared source loads no data twice.
- `refreshInterval` with a `stopWhen` condition on detail-page endpoint widgets.
- One shared error state for every widget of a failed source.
- Manifest schemas, validator, types and docs accept and describe the new keys.

## Impact

- `src/components/CnKpiGrid`, `CnStatsBlock`, `CnTableWidget`, `CnProgressBar`, `CnDataMatrix`, `CnDashboardPage`, `src/composables/useEndpointSource.js`.
- `src/schemas/app-manifest.schema.json`, `src/schemas/app-manifest-v2.schema.json`, `src/utils/validateManifest.js`, `src/types/manifest.d.ts`.
- New capability spec `manifest-report-pages`.
