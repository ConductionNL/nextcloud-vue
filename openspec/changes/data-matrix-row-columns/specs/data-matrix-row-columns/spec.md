## ADDED Requirements

### Requirement: A matrix row can show plain fields of its record

The `data-matrix` widget SHALL show, after the cell columns, one read-only column for each `rowColumns` entry, reading the named field of the row record.

#### Scenario: Row columns show after the cell columns
- **GIVEN** row columns that read a comment and a lifecycle field of the row record
- **WHEN** the grid renders
- **THEN** the columns show after the cell columns with each row's value

### Requirement: A matrix row action is offered by a condition

A `rowActions` entry with `when` SHALL be offered only on rows whose record satisfies the condition, and is dispatched through the shared action dispatcher.

#### Scenario: Only actions whose condition holds are offered
- **GIVEN** a row action shown when the lifecycle is finalised
- **WHEN** the grid renders rows in different lifecycles
- **THEN** only the finalised row offers it, and choosing it dispatches the action with the row

### Requirement: A matrix row can be read only

The widget SHALL make the cells of a row read only, and save nothing for it, when `readOnlyWhen` holds on the row record.

#### Scenario: Read-only row
- **GIVEN** a row whose lifecycle is not draft or review
- **WHEN** it renders
- **THEN** its cells are read only
