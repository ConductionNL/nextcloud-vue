## ADDED Requirements

### Requirement: A field can be computed from its record

A detail-card field or index column MAY declare `compute` with a `kind` of `duration`, `sum`, `count`, `map`, `formula` or `band`. The renderer MUST show the computed value through the field's formatter, and MUST show the empty placeholder when the inputs are missing, never an error.

#### Scenario: A detail card shows a computed value with its format
- **GIVEN** a detail card field with `compute` (duration between two dates, sum of a related list, currency, a label map)
- **WHEN** the card renders
- **THEN** the computed value shows with its format

#### Scenario: An index column and quick filter use a computed field
- **GIVEN** an index column or quick filter on a computed field (severity band, count from a related schema)
- **WHEN** the list renders
- **THEN** the column shows the value and the quick filter narrows on it

### Requirement: An index can group rows into buckets

An index MAY declare `dateBuckets` with buckets over a date field. Rows MUST sit under their bucket headings, and a field marked `inlineEdit` MUST be changeable in the row. The key is `dateBuckets`, not `groupBy`, because Shillinq's manifests already use `config.groupBy` as a plain string.

#### Scenario: Rows sit under date buckets
- **GIVEN** an index with `dateBuckets` such as Overdue, This week and Later on a date field
- **WHEN** it renders
- **THEN** rows sit under their bucket headings, and a field marked `inlineEdit` can be changed in the row

### Requirement: An index can reorder rows

An index MAY declare `reorder: { field }`. Moving a row up or down MUST save the new order in that field.

#### Scenario: The order is saved
- **GIVEN** an index with `reorder: { field: "position" }`
- **WHEN** the user moves a row up or down
- **THEN** the order is saved

### Requirement: The related-records widget can create inline

The related-records widget MAY declare `inlineCreate`. Adding a row MUST create a record linked to the page record without leaving the page.

#### Scenario: A related record is created inline
- **GIVEN** a related-records widget with `inlineCreate`
- **WHEN** the user adds a row
- **THEN** a record is created linked to the page record without leaving the page
