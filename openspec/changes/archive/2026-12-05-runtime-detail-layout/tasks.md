# Tasks: runtime-detail-layout

Sibling half of buildiq `case-page-layout-per-case-type` 3.2. Owner nextcloud-vue.

## 1. The read

- [x] 1.1 `layoutLeaf` prop on `CnDetailPage` (and `config.layoutLeaf` through `CnPageRenderer`), default `''`, no request when empty.
- [x] 1.2 After the object loads (and on id change), read `{apiBase}/objects/{register}/{schema}/{id}/integrations/{layoutLeaf}` and keep `items[0]` or null; a failing read is null.
  - jest: no request when empty; one request after load; null on 404 and on `items: []`.

## 2. The merge

- [x] 2.1 Effective `headerFields`, `sidebarTabs` and `widgets` computed from the props and the resolved layout per D2 (part replaces whole; absent part keeps the manifest's; unknown tab ids ignored with a warning).
  - jest: header replaced; tabs reordered, relabelled and narrowed; widgets replaced; absent parts kept.

## 3. Handing on

- [x] 3.1 Emit `layout-resolved` with the layout and expose it as `layout` on the injected `objectSidebarState` (D3).
  - jest: event payload carries `taskList` and `uploadFields`.

## 4. Docs

- [x] 4.1 Document `layoutLeaf` in the `CnDetailPage` docs and the manifest schema (`config.layoutLeaf`, string), with the buildiq leaf as the example.

Built 5 Dec 2026 (lane dossiq-3, overflow): `layoutLeaf` + `layoutApiBase` props, the read after the record loads keyed on register/schema/id/leaf (a stale answer for an earlier record is dropped), `effectiveHeaderFields` / `effectiveSidebarTabs` / `effectiveWidgets` / `effectiveLayout` with `hasGridLayout` and `sortedLayout` following the effective layout, `layout-resolved` and `objectSidebarState.layout`. `config.layoutLeaf` reaches the page through CnPageRenderer's config spread; manifest schema 2.235.0 (2.238.0 on merge) accepts it as a string. Evidence: `tests/components/CnDetailPageLayoutLeaf.spec.js` 10/10, every `CnDetailPage*` and `CnPageRenderer*` suite (124, 894 tests) green, `tests/schemas` 23 suites green, `check:docs` and `check:jsdoc` green, `_generated/CnDetailPage.md` regenerated. Archived 5 Dec 2026 (lane buildiq, overflow) after nextcloud-vue#2905 merged (05e17539); not done here: the buildiq consumer wiring (its own change, buildiq `case-page-layout-per-case-type` 3.2).

