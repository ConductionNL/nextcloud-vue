# object-row Specification

## Purpose

Let an index page draw its rows as a headerless list with the cells a table would show.

## Requirements

### Requirement: A list row can carry leading and trailing cells

CnObjectRow SHALL draw `config.leading` (one cell) before the title and `config.trailing` (a cell or a list) after the badge, each `{ key, widget?, widgetProps?, formatter?, width? }` rendered by CnCellRenderer with the row as its row, so `age`, `badge` and `date` with `due` render as in a table column. `config.subtitleTemplate` SHALL fill the meta line from the row, an empty field taking its separator with it. Without these keys the row SHALL render as before.

#### Scenario: The team queue

- **GIVEN** a list view whose `listConfig` has `leading: { key: "createdAt", widget: "age" }` and `trailing: [{ key: "caseType", widget: "badge" }, { key: "deadline", widget: "date", widgetProps: { due: {} } }]`
- **WHEN** a case created six days ago renders
- **THEN** its row starts with "6 days" and ends with the case type badge and the due text, with no table header

### Requirement: A list row can draw a note

With `config.noteTemplate`, CnObjectRow SHALL draw a line under its subtitle, filled as `subtitleTemplate` is, wrapping
over as many lines as it needs. `config.noteToneField` SHALL name the dot path of the tone: `error` draws the line in the
error colour at weight 600, anything else in the primary ink. An empty note SHALL draw nothing.

#### Scenario: Board DqTeamwachtrij

- **GIVEN** a row with a refused handover, tone `error`
- **THEN** the refusal reads under the meta line in the error colour

### Requirement: A list row's subtitle token can read through a formatter

A `subtitleTemplate` token `{field|formatter}` SHALL read the field through the host's formatter of that name
(`cnFormatters[formatter](value, row)`). An empty answer SHALL drop the part and its separator. An unknown formatter
SHALL leave the raw value. A token without a formatter SHALL read as before.

#### Scenario: DqTeamwachtrij

- GIVEN the template "{identifier} · {status|statusTypeName} · {priority|priorityPhrase}"
- AND formatters that name the status "Ontvangen" and the priority "prioriteit hoog"
- THEN the line reads "2026-0076 · Ontvangen · prioriteit hoog"
