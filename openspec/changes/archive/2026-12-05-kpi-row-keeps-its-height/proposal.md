---
kind: code
---

# Proposal: kpi-row-keeps-its-height

## Summary

On pipelinq My work, the dashboard's KPI row (`config.kpiRow`) was 2 px tall for its first ~100 ms: its widget (CnWorkspaceFilterWidget) is a lazily loaded component that draws nothing until its chunk has loaded. The row then grew to 128 px and moved the whole grid under it down by 126 px. That gave a layout shift of 0.055-0.058 per warm load on the sandbox reference stack.

CnDashboardPage now remembers the KPI row's settled height in the browser (localStorage, per user, app, page and viewport width, the same key as the grid's remembered heights plus `kpi-row`). It starts the row at that height (`min-height`) and holds it until every KPI cell has drawn its widget, or 4 s at the latest. It then lets the row size itself and remembers the height it settles at 1.5 s later. Nothing is held while editing or on a first visit.

## Scope

- `src/components/CnDashboardPage/CnDashboardPage.vue`: `kpiRowHeldPx`, `readKpiRowHeight`, `writeKpiRowHeight`, `kpiRowMemoryKey`, `holdKpiRowUntilDrawn`.
- No schema change, no manifest change, no new prop.
