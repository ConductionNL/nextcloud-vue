## ADDED Requirements

### Requirement: A facts part can read the first record of a related list

A part of a facts row or line that declares `firstFrom` (`{ register, schema, filter?, sort? }`) and a `path` SHALL show the value at `path` on the first record of that list, taken in the order `sort` names (`dir` `desc` unless `asc`), formatted and resolved as any path part. Tokens in the filter SHALL resolve against the record shown. Each list SHALL be read once per card. While the record is not read, when the list is empty and when it cannot be read, the part SHALL be left out and the rest of the line SHALL stand.

#### Scenario: The contract of the latest breach is named
- **GIVEN** a Prestaties row with a part counting the supplier's breached deliveries and a part `{ firstFrom: { schema: supplierDelivery, filter: { supplier: @objectId, slaBreached: true }, sort: { field: deliveredAt, dir: desc } }, path: contract, label: "in contract", resolve: { schema: supplierContract, labelField: reference } }`
- **AND** the supplier's latest breached delivery falls under contract C-2025-014
- **WHEN** the card is drawn
- **THEN** the row SHALL read "1 breach in contract C-2025-014"

#### Scenario: A supplier without breaches
- **GIVEN** that row for a supplier with no breached delivery
- **WHEN** the card is drawn
- **THEN** the row SHALL read "no breaches" with no contract part
