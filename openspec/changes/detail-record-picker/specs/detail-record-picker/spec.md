## ADDED Requirements

### Requirement: A data widget picker can follow another field

A field of `CnObjectDataWidget` whose `optionsFrom` names `@answer.<field>` in its `filter`, `params` or `where` SHALL read that field's current value, and SHALL read its options again when it changes.

#### Scenario: Record picker field
- **GIVEN** a detail page whose config lists a field with `optionsFrom` over a register and schema
- **WHEN** the page is shown or the field is edited
- **THEN** the field is chosen from a searchable list of records of that schema and stores the picked record's key
- **AND** the test `reads nothing for a field without a source` and `offers only the rows of the administration the object holds` cover it

#### Scenario: Filtered by another field
- **GIVEN** a picker whose filter names another field of the object (the administration)
- **WHEN** that field has a value
- **THEN** the list offers only records whose filter field matches it
- **AND** when the value changes the list is read again, and with no value the filter is left out
