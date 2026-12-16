## MODIFIED Requirements

### Requirement: A card follows the selected row

A side-column widget with `follows: { widget, register, schema, when? }` SHALL
be hosted on the followed row:

- its record, id, register and schema SHALL be the row's;
- `{field}` placeholders in its title SHALL be filled from the row;
- it SHALL show the selected row when `when` holds for it, else, while nothing
  is selected, the first row for which `when` holds;
- `when` MAY be a list of conditions, which holds for a row when any of them holds;
- it SHALL draw nothing when there is no such row.

#### Scenario: The choice list of the selected field
- **GIVEN** the Velden table lists Bouwkosten and Soort bouwwerk, and only Soort bouwwerk has options
- **WHEN** the page opens
- **THEN** the side card SHALL read "Keuzelijst: Soort bouwwerk" and list its options

#### Scenario: A field whose options come from a concept scheme
- **GIVEN** the card's `when` is a list: options not empty, or a concept scheme not empty
- **AND** Soort bouwwerk has no own options but names a concept scheme
- **WHEN** the page opens
- **THEN** the side card SHALL follow Soort bouwwerk
