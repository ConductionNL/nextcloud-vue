# Foundation entity record sources

## Why
OpenRegister's schema, register and source detail pages are `type: "custom"` because the detail page could only read register objects, organisations or an app endpoint whose url the manifest restates. Ruben decided on 29 Dec 2026 that these pages become manifest config over the shared widgets (ConductionNL/nextcloud-vue#3763).

## What changes
- `schemas`, `registers` and `sources` are named sources in `src/composables/indexSources.js`. Each is the endpoint source with OpenRegister's url filled in: a list read of `/apps/openregister/api/<collection>` and a one-record read of `/apps/openregister/api/<collection>/{id}`.
- The v2 manifest schema accepts the three names for `entitySource` and `headerMetaCounts`.
- `CnDetailPage` docs show a schema detail page.

## Impact
No backend change: the three `show` actions answer a bare object, and a 403 or 404 shows the not-found state. Unblocks ConductionNL/openregister#21646, #21647, #21671 and #21672.
