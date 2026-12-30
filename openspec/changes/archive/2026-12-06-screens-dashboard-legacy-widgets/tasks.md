# Tasks: screens-dashboard-legacy-widgets

## Implementation Tasks

### Task 1: Pin catalog widgets on a config.widgets dashboard
- **spec_ref**: `openspec/changes/screens-dashboard-legacy-widgets/specs/dashboard-page/spec.md#requirement-a-configwidgets-dashboard-mounts-catalog-widgets`
- **files**: `tests/components/ScreensDashboardLegacyWidgets.spec.js`
- [x] Test: banner, table and stat mount through the registry; the menu is off with `showWidgetActions: false`

### Task 2: Drop the Add footer on a board dashboard without widget actions
- **spec_ref**: `openspec/changes/screens-dashboard-legacy-widgets/specs/dashboard-page/spec.md#requirement-a-board-dashboard-without-widget-actions-drops-the-add-footer`
- **files**: `src/components/CnDashboardPage/CnDashboardPage.vue`
- [x] Implement: `collectionContent()` in `registryWidgetBindings`
- [x] Test: footer off in the board look, kept with `allowCreate: true`, kept without the board look
- [x] Browser: PtDashboard on :8080
  - or-x2, 6 Dec 2026, live on Nextcloud 34.0.6 + PostgreSQL 16.15, OpenRegister main, portaliq development built against @conduction/nextcloud-vue 2.312.0-dev.25, Zuiddrecht example site, admin at 1440 px: the board look is on (`cn-look-board`); PtDashboard mounts all 11 widgets (four stat KPIs, the "Vandaag eerst" banner, three record lists, the stats-blocks), no widget wrapper carries an Actions menu and no card draws an Add. PtDashboard's list cards are `record-list` now, which never draw an Add, so the footer drop was proved with two register-backed `table` cards added to the same page in a local build: the one without `allowCreate` drew no Add, the one with `allowCreate: true` drew Add; neither had a menu. The Availability dashboard (`table` widgets over an endpoint, `showWidgetActions: false`) also draws no menu and no Add.

### Task 3: Documentation
- **files**: `docs/components/cn-dashboard-page.md`
- [x] Document the footer rule next to `showWidgetActions`
