# Tasks: zuiddrecht-pixel-gaps

## Implementation Tasks

### Task 1: Navigation primary action runs a page action
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-navigation-primary-action-runs-a-page-action`
- **files**: `src/components/CnAppNav/CnAppNav.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement
- [x] Test

### Task 2: Menu entry counts a filtered list
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-menu-entry-counts-a-filtered-list`
- **files**: `src/components/CnAppNav/CnAppNav.vue`, `src/components/CnAppRoot/CnAppRoot.vue`
- [x] Implement
- [x] Test

### Task 3: Dashboard page hides its header
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-dashboard-page-can-hide-its-header`
- **files**: `src/components/CnDashboardPage/CnDashboardPage.vue`
- [x] Implement
- [x] Test

### Task 4: Widget header text link
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-widget-header-carries-a-text-link`
- **files**: `src/components/CnWidgetWrapper/CnWidgetWrapper.vue`, `src/components/CnDashboardPage/CnDashboardPage.vue`
- [x] Implement
- [x] Test

### Task 5: Index page title from the manifest
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-an-index-page-title-is-a-manifest-key`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`
- [x] Implement
- [x] Test

### Task 6: Table column secondary line
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-table-column-carries-a-secondary-line`
- **files**: `src/components/CnDataTable/CnDataTable.vue`
- [x] Implement
- [x] Test

### Task 7: Audit-trail widget app-wide feed
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-the-audit-trail-widget-reads-the-app-wide-feed`
- **files**: `src/components/CnAuditTrailWidget/CnAuditTrailWidget.vue`, `src/components/CnAuditTrailCard/CnAuditTrailCard.vue`
- [x] Implement
- [x] Test

### Task 8: Detail page eyebrow switch and breadcrumb
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-detail-page-drops-its-eyebrow-and-shows-a-breadcrumb`
- **files**: `src/components/CnDetailPage/CnDetailPage.vue`
- [x] Implement
- [x] Test

### Task 9: Navigation card and help entry
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-the-navigation-carries-a-card-and-a-help-entry`
- **files**: `src/components/CnAppNav/CnAppNav.vue`
- [x] Implement
- [x] Test

### Task 10: Resolved reference not drawn as uuid
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-resolved-reference-is-not-drawn-as-a-uuid`
- **files**: `src/components/CnCellRenderer/CnCellRenderer.vue`
- [x] Implement
- [x] Test

### Task 11: Brand emblem
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-the-brand-block-takes-an-emblem`
- **files**: `src/components/CnAppNav/CnAppNav.vue`
- [x] Implement
- [x] Test

### Task 12: Greeting header view switch
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-greeting-header-switches-views`
- **files**: `src/components/CnHeaderWidget/CnHeaderWidget.vue`
- [x] Implement
- [x] Test

### Task 13: Stat tile caption rule
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stat-tile-colours-its-caption-by-rule`
- **files**: `src/components/CnStatWidget/CnStatWidget.vue`, `src/css/kpi-card.css`
- [x] Implement
- [x] Test

### Task 14: Tabs widget segmented strip
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-tabs-widget-renders-a-segmented-strip`
- **files**: `src/components/CnTabsWidget/CnTabsWidget.vue`
- [x] Implement
- [x] Test

### Task 15: A plain schema slug is left as written
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-plain-schema-slug-is-left-as-written`
- **files**: `src/utils/schemaRefSlug.js`, `tests/utils/schemaRefSlug.spec.js`
- [x] Implement
- [x] Test

### Task 16: Stages widget bars variant
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-a-stages-widget-draws-bars`
- **files**: `src/components/CnStagesWidget/CnStagesWidget.vue`, `src/components/CnStagesWidget/stagesModel.js`
- [x] Implement
- [x] Test

### Task 17: An app root can hide its menu
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-an-app-root-can-hide-its-menu`
- **files**: `src/components/CnAppRoot/CnAppRoot.vue`
- [x] Implement
- [x] Test

### Task 18: Small opt-ins from the decidiq and learniq lanes
- **spec_ref**: `openspec/changes/zuiddrecht-pixel-gaps/specs/zuiddrecht-pixel-gaps/spec.md#requirement-small-opt-ins-from-the-decidiq-and-learniq-lanes`
- **files**: `src/components/CnAppNav/CnAppNav.vue`, `src/components/CnObjectListWidget/CnObjectListWidget.vue`, `src/components/CnCellRenderer/CnCellRenderer.vue`
- [x] Implement
- [x] Test

> Verified 5 Dec 2026 (or-11 overflow): built in nextcloud-vue#1337 (schema 2.46.0); on development 95e986af the change's tests pass, 87 of 87 in 21 suites (CnAppNavPixelGaps, CnAppRootMenuItemCounts, CnDashboardPageShowHeader, CnWidgetWrapperHeaderLink*, CnIndexPageCountSubtitle, CnDataTableSecondary*, CnAuditTrailAppScope, CnDetailPageBreadcrumbEyebrow, CnCellRendererUuidClass, CnHeaderWidgetViews, CnStatWidgetCaptionRule, CnTabsWidgetSegmented).
