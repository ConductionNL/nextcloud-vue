## Tasks

- [x] Check first: `CnFacetSidebar` exists and the endpoint source has `facets`; reuse them for object indexes.
- [x] `facetSource` on `CnIndexPage` (`src/utils/facetSource.js`, wired in `CnIndexPage.vue`).
- [x] Declared `declaredFilters` (search, year, number range, date range) on `CnIndexPage` (`src/utils/declaredFilters.js`); the range controls and the address handling already existed for `sidebar.fields`, which `declaredFilters` feeds.
- [x] Manifest schema accepts `facetSource` (v2). `declaredFilters` too. The validator and `manifest.d.ts` need no change: the schema validates the page config.
- [x] Unit tests: `tests/utils/facetSource.spec.js`, `tests/components/CnIndexPageFacetSource.spec.js`.
- [x] Docs for `facetSource` and `declaredFilters` in `docs/components/cn-index-page.md`.
- [x] Spec delta in `openspec/changes/index-facet-source/`.
