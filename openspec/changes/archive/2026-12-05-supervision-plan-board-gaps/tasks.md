# Tasks: supervision-plan-board-gaps

### Task 1: A year page filter can offer the coming years
- **spec_ref**: `openspec/changes/supervision-plan-board-gaps/specs/supervision-plan-board-gaps/spec.md#requirement-a-year-page-filter-can-offer-the-coming-years`
- **files**: `src/utils/periodOptions.js`, `src/mixins/pageFilters.js`, `docs/components/cn-dashboard-page.md`
- [x] Implement: `ahead` on `yearOptions`, `generatedPageFilterDefault` seeds the current year or quarter
- [x] Test: `tests/components/CnSupervisionPlanBoardGaps.spec.js`

### Task 2: A header action can end the description line as a link
- **spec_ref**: `openspec/changes/supervision-plan-board-gaps/specs/supervision-plan-board-gaps/spec.md#requirement-a-header-action-can-end-the-description-line-as-a-link`
- **files**: `src/components/CnDashboardPage/CnDashboardPage.vue`, `docs/components/cn-dashboard-page.md`
- [x] Implement: `descriptionHeaderActions`, drawn through CnActionButtons on the description line
- [x] Test: `tests/components/CnSupervisionPlanBoardGaps.spec.js`

### Task 3: A record list row can draw its bar between its title and its figure
- **spec_ref**: `openspec/changes/supervision-plan-board-gaps/specs/supervision-plan-board-gaps/spec.md#requirement-a-record-list-row-can-draw-its-bar-between-its-title-and-its-figure`
- **files**: `src/components/CnRecordListWidget/CnRecordListWidget.vue`, `docs/components/cn-record-list-widget.md`
- [x] Implement: `bar.placement: "middle"`
- [x] Test: `tests/components/CnSupervisionPlanBoardGaps.spec.js`
