## ADDED Requirements

### Requirement: A matrix widget reads its rows, columns and cells from an endpoint

The `data-matrix` widget SHALL read rows, columns and cells from the endpoint named by `source.url`, with `source.params` sent as query parameters after page tokens are filled, and SHALL show rows that carry a `group` under a heading row per group.

#### Scenario: The matrix is filled from the endpoint
- **GIVEN** a widget with `source.url` whose response has two rows, two columns and a cell value for some of them
- **WHEN** the widget loads
- **THEN** each row shows under its group heading and each cell shows its value, an empty one staying empty

#### Scenario: A read-only matrix writes nothing
- **GIVEN** a widget with `readOnly` set and a `source`
- **WHEN** the reader clicks a cell
- **THEN** no input opens and no request is sent

#### Scenario: A page token is not filled yet
- **GIVEN** `source.params` names `@object.id` and the page record has not loaded
- **WHEN** the widget mounts
- **THEN** no request is sent

#### Scenario: A page picker narrows the source
- **GIVEN** `source.params` names `@workspace.subject` and the page has a picker that writes `subject` to the workspace
- **WHEN** the user picks a subject
- **THEN** the widget reads the source again with `subject` as a query parameter, and without a choice the parameter is left out
