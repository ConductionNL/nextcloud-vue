# nc-dashboard-widgets Specification

## Purpose

A Nextcloud Dashboard row says how its date stands.

## Requirements

### Requirement: A dashboard row says how its date stands

With `due: { field, ... }`, CnNcDashboardList SHALL draw each row's trailing line as the library's due text of that field: the days overdue, "Due today", the days left with `upcomingLabel` (else the date), or `emptyText` without a date, in place of `subtitle`.

#### Scenario: Deadline alerts

- **GIVEN** cases due three days ago, today and in two days, and one without a deadline
- **THEN** their lines read "3 days overdue", "Due today", "2 days remaining" and "No deadline"

### Requirement: Dashboard widgets are configuration

`registerNcDashboardWidgets(widgets, { appId })` SHALL register every widget with an id through `OCA.Dashboard.register`, and SHALL register nothing when the Dashboard is absent. Opening a widget SHALL mount `CnNcDashboardList` with its `config`, or its own `component` with its `props` and title, with the app's translate provided. `CnNcDashboardList` SHALL read OpenRegister objects or an endpoint, list at most `limit` rows with a `title` and `subtitle` template, open a row's `href` like a link, show a "View all" link, and say when the list could not be read.

#### Scenario: Open cases on the Nextcloud Dashboard

- **GIVEN** dossiq registers `dossiq_cases_overview_widget` with an OpenRegister source on `dossiq/case`
- **WHEN** the user opens the Nextcloud Dashboard
- **THEN** the widget lists the cases with their numbers, links each to its case page, and links "View all" to the Cases page
