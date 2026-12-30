## ADDED Requirements

### Requirement: The board look can draw the breadcrumb above the header

A detail page in the board look SHALL draw its breadcrumb in the header's second row unless its configuration sets `breadcrumbPlacement` to `above`; then it SHALL draw the breadcrumb once, on a line of its own above the header, and not in the second row.

#### Scenario: A KVK case page
- **GIVEN** a detail page in the board look with a breadcrumb and `breadcrumbPlacement: 'above'`
- **WHEN** the page renders a record
- **THEN** the breadcrumb SHALL be drawn once, before the header
- **AND** the header's second row SHALL hold the pills and the meta line without it

#### Scenario: The default stays
- **GIVEN** a detail page in the board look without `breadcrumbPlacement`
- **WHEN** the page renders a record
- **THEN** the breadcrumb SHALL be drawn in the header's second row only
