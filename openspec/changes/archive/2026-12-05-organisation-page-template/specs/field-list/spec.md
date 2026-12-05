# field-list Delta

## ADDED Requirements

### Requirement: A table column can be a template

A `field-list` column (or row field) MAY carry `template`: a field template, or a list of them. The cell SHALL show the
first template whose tokens all have a value, and nothing when none does. A column with a template needs no `path`.

#### Scenario: an address on one line, falling back to the place

- **GIVEN** a column `template: ["{address.street} {address.houseNumber}, {address.postcode} {address.place}", "{address.place}"]`
- **WHEN** one entry has a full address and another only a place
- **THEN** the first row reads "Polderweg 5, 8021PD Zwolle" and the second "Kampen"
- @e2e exclude {covered by tests/components/CnFieldListWidgetTemplateColumn.spec.js}
