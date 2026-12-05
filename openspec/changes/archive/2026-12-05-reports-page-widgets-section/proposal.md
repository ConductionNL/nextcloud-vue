# Proposal: reports-page-widgets-section

## Why

Board DqRapportages draws dossiq's reports page with, under the report cards, the KCC report read from pipelinq: its own title ("KCC volume and SLA, week ..."), a line for team leads, team / channel / employee filters, Export: Excel and Export: PDF, then tiles and charts. `CnReportsPage` already draws `widgets` + `layout` as a dashboard grid under the cards, but always headerless, so the grid has no title, no filters and no actions, and the pipelinq change `kcc-report-top-occupancy-forecast-export` cannot finish its last task (the panel as dossiq manifest config).

## What changes

`config.widgetsSection: { title?, description?, pageFilters?, headerActions?, dateRange?, kpiRow?, kpiColumns?, requiresApp? }` is handed to the dashboard grid as its own props. With a title the grid draws its header row (title, description, filters, range picker, actions); widgets read `@page.<key>` and `@range.from` / `@range.to` as on a dashboard page. `requiresApp` hides the grid when that app is missing.

## Impact

`CnReportsPage` only. Without `widgetsSection` nothing changes.
