# Tasks: screens-relation-pages

## Implementation Tasks

### Task 1: A tab can hold a stack of widgets
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-tab-can-hold-a-stack-of-widgets`
- **files**: `src/components/CnTabsWidget/CnTabsWidget.vue`, `src/css/look-board-detail.css`, `docs/components/cn-tabs-widget.md`
- [x] Implement: `widgetIds` resolution, stacked panel, label default, countFrom on the first list
- [x] Test: stack order, unresolved id skipped, label default, widgetId unchanged (`tests/components/CnTabsWidgetStack.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 2: A record list
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-record-list-shows-the-objects-that-point-at-this-record`
- **files**: `src/components/CnRecordListWidget/`, `src/utils/fillTemplate.js`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `src/utils/widgetDispatch.js`, `src/components/CnWidgetGrid/registerDashboardWidgets.js`, `src/utils/libraryWidgetKeys.js`, `docs/components/cn-record-list-widget.md`
- [x] Implement: fetch, templates with formats, rows / feed / inline, header link and note with `{total}` (the detail host draws them in the card header), empty and error lines
- [x] Test: each presentation, first-filled trailing, total in the header, no fetch while a token is unresolved (`tests/components/CnRecordListWidget.spec.js`, `tests/utils/fillTemplate.spec.js`, `tests/components/CnDetailWidgetHostRendererHeader.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 3: The facts card draws contact details, identity and a lead (on top of lane A's `facts`, #1477)
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-the-facts-card-draws-contact-details-identity-and-a-lead`
- **files**: `src/components/CnFactsWidget/CnFactsWidget.vue`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `src/css/look-board-detail.css`, `docs/components/cn-facts-widget.md`
- [x] Implement: email / phone / url / masked formats, reveal (event + `cn:facts:reveal` bus channel), copy, row icon, lead, text lines, constant text, action, header action (the detail host draws it in the card header, also on a side card)
- [x] Test: each key, reveal event, mailto and tel links, entries without the keys unchanged (`tests/components/CnFactsWidgetRelationKeys.spec.js`, `tests/components/CnDetailWidgetHostRendererHeader.spec.js`, e2e `e2e/screens-relation-pages.e2e.js`)

### Task 4: Constant and count header pills (schema 2.85.0)
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-header-pill-can-be-a-constant-or-a-count`
- **files**: `src/utils/detailActionModel.js`, `src/components/CnDetailPage/CnDetailPage.vue`, `src/schemas/app-manifest-v2.schema.json`, `docs/components/cn-detail-page.md`
- [x] Implement: `text`, `countFrom` + `countLabel` (`resolvePill`, `pillCountSource`, `resolveCountPill`; CnDetailPage counts on record change and page refresh); schema 2.85.0
- [x] Test: constant pill, count 1 and 2, 0 and failure render nothing, field pill unchanged (`tests/components/CnDetailPageCountPills.spec.js`, schema spec)

### Task 5: Per-row count column
- **spec_ref**: `openspec/changes/screens-relation-pages/specs/relation-pages/spec.md#requirement-a-list-column-can-count-related-objects-per-row`
- **files**: `src/utils/rowCountColumns.js`, `src/components/CnIndexPage/CnIndexPage.vue`, `src/css/index-page.css`, `docs/components/cn-index-page.md`
- [x] Implement and test — `countFrom` column: visible rows counted in one batch (`fetchListTotals`), `@row.<field>` filled per row, pill, "None" (nl "Geen") for 0, a consumer slot wins; jest `tests/utils/rowCountColumns.spec.js` + `tests/components/CnIndexPageRowCounts.spec.js` 5 passed; e2e `e2e/row-count-column.e2e.js` (harness `?l6=row-count-column`) 1 passed, mutation (count cells off) caught (or-12, 5 Dec)

### Task 6: Harness and e2e
- [x] `e2e/harness` person page with a stack tab, record lists and facts cards; `e2e/screens-relation-pages.e2e.js` — run 5 Dec (or-12): 7 passed (harness `?relation=person`, RelationPagesHarness.vue)

### Task 7: Live check
- [ ] shillinq ShKlant / ShLeveranciers pixel diff (lane R phase 2); pipelinq and dossiq through their lanes (round6/R/apply-*.md)
  - open (or-12, 5 Dec): a pixel diff of the consuming apps' pages against their boards, after the next `@conduction/nextcloud-vue@dev` reaches shillinq, pipelinq and dossiq; their lanes own those pages
