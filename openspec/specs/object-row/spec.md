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
