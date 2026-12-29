## Tasks

- [x] Check first: `CnFacetSidebar` exists and the endpoint source has `facets`; reuse them for object indexes.
- [x] `facetSource` on `CnIndexPage` (`src/utils/facetSource.js`, wired in `CnIndexPage.vue`).
- [ ] Declared `filters` (search, year, number range, date range) on `CnIndexPage`.
- [x] Manifest schema accepts `facetSource` (v2). Validator and `manifest.d.ts` need no change for it; check again with `filters`.
- [x] Unit tests: `tests/utils/facetSource.spec.js`, `tests/components/CnIndexPageFacetSource.spec.js`.
- [ ] Docs for `filters`; `facetSource` is documented in `docs/components/cn-index-page.md`.
- [x] Spec delta in `openspec/changes/index-facet-source/`.
