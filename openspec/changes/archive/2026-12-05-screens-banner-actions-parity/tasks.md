# Tasks: screens-banner-actions-parity

## Implementation Tasks

### Task 1: The board attention card shows the board's actions
- **spec_ref**: `openspec/changes/screens-banner-actions-parity/specs/banner-actions/spec.md#requirement-the-board-attention-card-shows-the-boards-actions`
- **files**: `src/components/CnBannerWidget/CnBannerWidget.vue`, `docs/components/dashboard-widget-catalog.md`
- [x] Implement: `actionCap` (maxActions prop or content, four under the board look, two without)
- [x] Test: two without the look, four in order with the primary last under the look, maxActions from prop and content, invalid values ignored (`tests/components/CnBannerWidgetBoardActions.spec.js`)

### Task 2: Manifest schema
- [x] `content.actions` maxItems 4 and `content.maxActions`
  - Done 5 Dec 2026 as schema 2.237.0 (the next minor, recorded in `tests/schemas/app-manifest-v2.schema.hashes.json`; DECISION or-06: additive and optional, so a minor bump). The banner's keys live on `props`, so the schema has `props.actions` maxItems 4 and `props.maxActions` (integer >= 1). Tests in `tests/schemas/app-manifest-v2.schema.spec.js`: four actions + maxActions valid, a fifth action and maxActions 0 / 1.5 refused (23 suites, 654 passed).
