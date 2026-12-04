# Tasks: dashboard-shown-card-under-grown-cells

### Task 1: A card brought back stands under the cards above it
- **spec_ref**: `openspec/changes/dashboard-shown-card-under-grown-cells/specs/dashboard-grid/spec.md#requirement-a-card-the-layout-brings-back-stands-under-the-cards-above-it`
- **files**: `src/components/CnDashboardGrid/CnDashboardGrid.vue`
- [x] Implement: `placeUnderCardsAbove` for added cards, the skyline for a card moved down
- [x] Test: `tests/components/CnDashboardGridShownUnderGrownCell.spec.js`

### Task 2: The cards keep their row order after a change
- **spec_ref**: `openspec/changes/dashboard-shown-card-under-grown-cells/specs/dashboard-grid/spec.md#requirement-the-cards-keep-their-row-order-after-a-change`
- **files**: `src/utils/gridStack.js`, `src/components/CnDashboardGrid/CnDashboardGrid.vue`
- [x] Implement: `planRowOrder`, `placeInRowOrder` after a sync and after each measure round
- [x] Test: `tests/utils/gridStackPlanRowOrder.spec.js`, `tests/components/CnDashboardGridShownUnderGrownCell.spec.js`
