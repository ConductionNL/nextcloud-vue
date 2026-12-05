# Tasks: widget-content-kept-between-renders

### Task 1: A widget keeps its content object between renders
- **spec_ref**: `openspec/changes/widget-content-kept-between-renders/specs/dashboard-page/spec.md#requirement-a-widget-keeps-its-content-object-between-renders`
- **files**: `src/components/CnDashboardPage/CnDashboardPage.vue`
- [x] Implement: `withoutCreate` keeps the board look's copy per content object; `widgetListeners(item)` keeps one listener object per widget id
- [x] Test: `tests/components/CnDashboardPageContentKept.spec.js` (same content object, no widget re-render on a page re-render, a fresh copy after an in-place change)
- [x] Measure: dossiq My work and Dashboard, script CPU per warm load before/after in the PR
