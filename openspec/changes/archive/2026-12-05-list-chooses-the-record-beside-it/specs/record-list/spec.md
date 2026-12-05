## ADDED Requirements

### Requirement: A record list can choose the record the cards beside it show

A record list whose content declares `selects: true` SHALL draw each row that has no link of its own as a button that chooses the row's record, and SHALL emit `select` with the chosen row. Once its rows are read it SHALL choose the first row, unless the row chosen before is still listed; a click SHALL choose the clicked row; an empty list SHALL emit `select` with null. The chosen row SHALL be marked as pressed. A list without `selects` SHALL choose nothing.

#### Scenario: The first supplier is chosen
- **GIVEN** a supplier list with `selects: true` listing Aannemer Visser B.V. and Groenwerk Zuiddrecht
- **WHEN** the rows are read
- **THEN** the list SHALL emit `select` with Aannemer Visser B.V.
- **AND** its row SHALL be marked as pressed

#### Scenario: Another supplier is clicked
- **GIVEN** that list
- **WHEN** the reader clicks Groenwerk Zuiddrecht
- **THEN** the list SHALL emit `select` with Groenwerk Zuiddrecht
