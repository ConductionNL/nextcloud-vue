# record-list-table Specification

## Purpose

A record list can draw its rows as a small table with a header, as board DqTeamwachtrij draws the work per case type.

## Requirements

### Requirement: A record list can draw its rows as a small table

With `presentation: "table"` the record list SHALL draw a header row with each `columns` entry's translated `label`,
and one row per record with one cell per column, filled from the column's `value` template. A column with
`align: "end"` SHALL be right-aligned. A cell whose number is above the column's `alertAbove` SHALL read bold in the
danger colour. A `footnote` SHALL be drawn, translated, under the list in any presentation.

#### Scenario: Board DqTeamwachtrij

- **GIVEN** columns Zaaktype `{title}`, Open `{open}` and Wacht `{waiting}` with `align: "end"` and `alertAbove: 0`
  on Wacht, and a footnote
- **THEN** a row with 4 waiting cases reads its Wacht cell in bold red, a row with 0 waiting in the plain colour, and
  the footnote stands under the table

### Requirement: A table row can carry a second line and an actions menu

In the `table` presentation a column with `sub` SHALL draw that template, filled from the row, as a muted second line under the cell's text, and nothing when it fills empty. When `rowActions` is set, the table SHALL end with a column headed by the translated `rowActionsHeader` (default "Actions") whose cell holds the row's actions menu, named by `rowActionsLabel`, with the entries whose `visibleWhen` holds for that row. An `endpoint` entry SHALL be called with the row's `{field}` tokens filled in and the list read again, as in the `rows` presentation.

#### Scenario: Board OrArchivering

- **GIVEN** a table with column Lijst `{title}` and `sub` `{summary}`, and row actions Approve (`endpoint` `/api/archival/destruction-lists/{uuid}/approve`) and Reject, both visible when `status` is `in_review`
- **THEN** the Lijst cell reads the title with the summary under it, the last column is headed "Actions", a list in review offers Approve and Reject, a destroyed list has an empty actions cell, and choosing Approve posts to that list's approve url

### Requirement: A template can write the values of a map

A template token `{path|values}` SHALL write the text and number values of the map or list at `path`, in their order, joined by " · ". Empty values and nested maps or lists SHALL be left out. When no value is left the token is empty, so the whole template is empty.

#### Scenario: a variant's attributes
- GIVEN a variant with attributes `{ voor: "Huishouden", containers: "grijze en blauwe containers" }`
- WHEN the column `{attributes|values}` is filled
- THEN it reads "Huishouden · grijze en blauwe containers"

### Requirement: A table column can name candidate templates

A `table` column whose `value` is a list of templates SHALL show, per row, the
first template that fills; a column whose candidates all stay empty SHALL show
an empty cell.

#### Scenario: a household row that only says a case exists
- GIVEN a column `{ "label": "Case", "value": ["{identifier} {title}", "{domain}"] }`
- WHEN a row holds `{ domain: "Participatiewet" }` and no identifier or title
- THEN its cell reads "Participatiewet"

### Requirement: An empty toned cell draws no label

A `table` column with a `tone` SHALL draw no coloured label in a cell whose
text is empty.

#### Scenario: An empty cell stays empty

- **GIVEN** a `table` column with a `tone` and a row whose value is empty
- **THEN** that cell draws no coloured label
