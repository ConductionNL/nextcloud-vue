## ADDED Requirements

### Requirement: A row action can be hidden on an endpoint's answer

An index page row action whose `visibleWhen` holds an endpoint or source condition, alone or inside `all` next to conditions on the row, SHALL have that condition asked once for the page, on load and after a refresh, not once per row. The action SHALL be drawn only on rows where that answer holds and the row conditions hold. While the answer is out, and when the request fails, the action SHALL be hidden. A row action without such a condition SHALL make no request.

#### Scenario: The endpoint is asked once and the row part stays per row
- **GIVEN** a row action with `visibleWhen: { all: [{ endpoint, field: "available", op: "eq", value: true }, { field: "file", op: "notEmpty" }] }`
- **WHEN** the endpoint answers `available: true`
- **THEN** the endpoint was asked once, and the action shows on rows with a file and not on rows without one

#### Scenario: A failed or negative answer hides the action
- **GIVEN** the same row action
- **WHEN** the endpoint answers `available: false`, or the request fails
- **THEN** the action is hidden on every row

#### Scenario: Row-only conditions make no request
- **GIVEN** row actions whose `visibleWhen` only reads the row, or that have none
- **WHEN** the page loads
- **THEN** no request is made and the actions are decided per row as before
