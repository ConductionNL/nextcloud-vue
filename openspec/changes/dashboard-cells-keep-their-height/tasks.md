# Tasks: dashboard-cells-keep-their-height

### Task 1: Draw the cards at their places on load
- **spec_ref**: `openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-the-cards-are-drawn-at-their-places-on-load`
- **files**: `src/components/CnDashboardGrid/CnDashboardGrid.vue`
- [x] Implement: GridStack built with `animate: false`, `animateOnceDrawn`
- [x] Test: `tests/components/CnDashboardGridHeldHeights.spec.js`

### Task 2: Start size-to-content cells at their remembered height
- **spec_ref**: `openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-size-to-content-cell-starts-at-its-remembered-height`
- **files**: `src/components/CnDashboardGrid/CnDashboardGrid.vue`, `src/components/CnDashboardPage/CnDashboardPage.vue`
- [x] Implement: `heightMemoryKey`, `readHeldRows`, `writeHeights`, `startRows`, `heldMinRows`, `saveHeights`, `gridHeightMemoryKey`
- [x] Test: `tests/components/CnDashboardGridHeldHeights.spec.js`

### Task 3: Release the held heights once the widgets have loaded
- **spec_ref**: `openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-held-height-is-released-once-the-widgets-have-loaded`
- **files**: `src/components/CnDashboardGrid/CnDashboardGrid.vue`
- [x] Implement: `scheduleHeldRelease`, `noteFitContentChange`, `releaseHeldRows`
- [x] Test: `tests/components/CnDashboardGridHeldHeights.spec.js`

### Task 4: A stat tile is as tall loading as loaded
- **spec_ref**: `openspec/changes/dashboard-cells-keep-their-height/specs/dashboard-grid/spec.md#requirement-a-stat-tile-is-as-tall-loading-as-loaded`
- **files**: `src/components/CnStatWidget/CnStatWidget.vue`
- [x] Implement: the loading box and placeholder lines
- [x] Test: `tests/components/CnStatWidgetLoadingHeight.spec.js`
