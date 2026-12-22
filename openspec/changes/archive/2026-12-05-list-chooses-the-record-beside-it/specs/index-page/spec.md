## ADDED Requirements

### Requirement: A card after the list can show the record a list beside it chose

A card after an index list that declares `selectionFrom` with the id of a choosing record list after the same list SHALL show the record that list chose as its own record: its `@objectId` and `@object.<field>` tokens SHALL read the chosen record, and `{field}` in its title SHALL be filled from it. The card SHALL NOT be drawn while the list has chosen nothing, and SHALL be drawn again for the new record when the choice changes.

#### Scenario: Qualification of the chosen supplier
- **GIVEN** a supplier list with `selects: true` and a card "Kwalificatie: {legalName}" with `selectionFrom` naming it, whose filter reads `supplier: @objectId`
- **WHEN** the list chooses Aannemer Visser B.V.
- **THEN** the card SHALL be titled "Kwalificatie: Aannemer Visser B.V." and read that supplier's qualifications
- **WHEN** the reader then chooses Groenwerk Zuiddrecht
- **THEN** the card SHALL show Groenwerk Zuiddrecht's

#### Scenario: Nothing to choose
- **GIVEN** that page with no suppliers
- **THEN** the qualification card SHALL NOT be drawn

### Requirement: The cards after the list can form a headed section of columns

An index page whose configuration declares `afterListSection` with a title SHALL draw that title as a heading above the cards after the list, with its subtitle under it. With `columns: 'auto'` the cards SHALL stand side by side, each at least 300px wide, wrapping as the width requires. Without `afterListSection` the cards SHALL stack as before.

#### Scenario: The Leveranciers section
- **GIVEN** a contracts page with `afterListSection: { title: "Leveranciers", subtitle: "Het register van leveranciers ...", columns: "auto" }` and three cards after the list
- **THEN** the page SHALL draw the heading Leveranciers with the line under it, and the three cards side by side at 1440px
