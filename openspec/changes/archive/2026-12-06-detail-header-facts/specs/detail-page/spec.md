## ADDED Requirements

### Requirement: A detail header can draw labelled facts under the name

A detail page with `headerFacts` SHALL draw, under the record's name, each fact as a muted label and a bold value, side by side and wrapping, in the declared order. A fact's `text` SHALL be filled from the record as `headerLine` is, including `{path|postcode}` for a Dutch postcode with its space. A fact whose `when` does not hold, or whose template fills no token, SHALL be left out, and a page without facts SHALL draw no list.

#### Scenario: A company's facts
- **GIVEN** a company page with `headerFacts` for KVK-nummer `{kvkNumber}`, Hoofdvestiging `{establishments.0.identifier}` and Bezoekadres `{address.streetName} {address.houseNumber}, {address.postcode|postcode} {address.place}`
- **WHEN** it renders Groenwerk Van Dijk B.V.
- **THEN** the header SHALL read "KVK-nummer 90733105", "Hoofdvestiging 990000733101" and "Bezoekadres Veenbloemweg 5, 3812 ZX Amersfoort" under the name, as kvk/DqCompany draws it
