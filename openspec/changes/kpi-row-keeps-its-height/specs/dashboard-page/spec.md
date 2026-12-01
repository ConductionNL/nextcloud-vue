# dashboard-page Delta: kpi-row-keeps-its-height

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [kpi-row-keeps-its-height](../../)

## Purpose

The KPI row does not push the dashboard down when its widgets arrive.

## ADDED Requirements

### Requirement: The KPI row starts at its remembered height

Outside edit mode, CnDashboardPage SHALL remember the height its KPI row settled at (in the browser, per user, app, page and viewport width in 100 px steps). On the next visit it SHALL start the KPI row at that height as its minimum, and SHALL hold it until every KPI cell has drawn its widget, or 4 s after mount at the latest. Once released, the row SHALL take its own height, and that height SHALL be remembered. Storage that is blocked or full SHALL leave the row as it was without this.

#### Scenario: pipelinq My work, a returning reader

- **GIVEN** the reader opened My work before and its KPI row (a lazily loaded workspace filter) settled at 128 px
- **WHEN** the reader opens My work again
- **THEN** the KPI row is 128 px tall before its widget has loaded
- **AND** the grid under it does not move down when the widget draws
