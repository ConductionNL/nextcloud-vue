## ADDED Requirements

### Requirement: The widgets under the cards can carry their own header and filters

With `config.widgetsSection` set, CnReportsPage SHALL hand its `title`, `description`, `pageFilters`, `headerActions`, `dateRange`, `kpiRow` and `kpiColumns` to the dashboard grid it draws under the cards, and SHALL show the grid's header row when the section has a title. A section naming `requiresApp` SHALL hide the grid when that app is not installed. Without `widgetsSection` the grid SHALL stay headerless.

#### Scenario: the KCC report on dossiq's reports page
- **GIVEN** a reports page whose widgets section is titled "KCC volume and SLA" with a channel filter, a date range and an Excel export, and pipelinq is installed
- **WHEN** the page renders
- **THEN** the grid under the cards SHALL show that title, the filter, the range and the export, and its widgets SHALL read the filter as `@page.channel`

#### Scenario: the app the section reads from is missing
- **GIVEN** the same section with `requiresApp: pipelinq` and pipelinq not installed
- **WHEN** the page renders
- **THEN** no widgets grid SHALL be drawn
