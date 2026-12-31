# data-matrix-page-widget Specification

## ADDED Requirements

### Requirement: A matrix widget reads and saves its cells

The `data-matrix` widget SHALL take its rows from `rows` and/or `rowSource`, its columns from `columns` and/or
`columnSource`, and its cells from `cells` `{ register, schema, filter?, rowField, columnField, valueField }`, one record
per cell. Filters SHALL resolve `@objectId` and `@object.<path>` against the page record and SHALL NOT be listed while a
token is unresolved. An edited cell SHALL be saved at once: its record PATCHed with the new value, a missing record
created with the row, the column, the value and the resolved filter fields, or with `save` the declared endpoint called.
A refused save SHALL put the cell back and show the server's words.

#### Scenario: Edit a cell and save it

- **GIVEN** a matrix widget with rows from one schema, columns from another and cells from a third
- **WHEN** the user edits a cell
- **THEN** the value is saved to the cell record (or a declared endpoint)

#### Scenario: A refused save

- **GIVEN** a matrix widget whose cell save the server refuses
- **WHEN** the user edits a cell
- **THEN** the cell shows its stored value again and the server's message is shown

### Requirement: A reader can choose the columns

With `columnsPicker: true` the widget SHALL show a column chooser; only the chosen columns SHALL show, and the choice
SHALL be kept in the address as `columns`.

#### Scenario: Choose columns

- **GIVEN** a matrix with `columnsPicker: true`
- **WHEN** the user chooses columns
- **THEN** only those columns show and the choice stays in the address

### Requirement: A matrix cell can be tri-state

A `CnDataMatrix` column of type `tristate` SHALL show yes, no or unknown, and a click (or Enter) SHALL move the cell to
the next state, yes to no to unknown to yes, emitting `cell-edit` with `true`, `false` or `null`.

#### Scenario: Cycle a tri-state cell

- **GIVEN** a cell type `tristate`
- **WHEN** the user clicks it
- **THEN** it cycles yes, no and unknown

### Requirement: Row and column actions dispatch through the shared dispatcher

Row and column actions declared on the widget SHALL be dispatched through the page's action dispatcher, else the shared
action dispatcher, with the row or column as context.

#### Scenario: Run a row action

- **GIVEN** row and column actions
- **WHEN** the user runs one
- **THEN** it dispatches through the shared action dispatcher
