# Tasks: dashboard-resize-keeps-row-order

### Task 1: GridStack's resize pass keeps the row order
- **spec_ref**: `openspec/changes/dashboard-resize-keeps-row-order/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change`
- **files**: `src/components/CnDashboardGrid/CnDashboardGrid.vue`
- [x] Implement: `keepOrderOnResize` wraps GridStack's `onResize` and runs `placeClearRows` + `placeInRowOrder` after it
- [x] Test: `tests/components/CnDashboardGridShownUnderGrownCell.spec.js`
- [x] Live: LaunchPad Zuiddrecht Permits team before/after on the sandbox reference stack (PR body)
