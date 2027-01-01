## ADDED Requirements

### Requirement: A form field repeats as line items with its own sub-fields

A `type: "form"` page SHALL accept a field of `type: "lines"` that carries
its own `fields` (the sub-fields of one row, in the form field shape),
and optionally `minItems` (at least 1, default 1), `maxItems` and
`addLabel`. The manifest schema SHALL refuse a `lines` field without
`fields`. `CnFormPage` SHALL render the field as rows of its sub-fields
with an Add button below them and a Remove button per row. Remove SHALL
be disabled while `minItems` rows are left, and Add SHALL be disabled
once `maxItems` rows are shown. The field's value SHALL be an array of
objects, one per row, keyed by sub-field key, in the order shown.

#### Scenario: The form opens with one empty row

- GIVEN a form page field `{ "key": "signers", "type": "lines", "fields": [ ... ] }` with its own sub-fields
- WHEN the form opens
- THEN it shows one empty row with those sub-fields, an Add button, and a Remove button per row that is disabled while one row is left

#### Scenario: The rows are sent as an array in the order shown

- GIVEN the user adds and removes rows
- WHEN the form is submitted
- THEN the field is sent as an array of objects, one per row, in the order shown

#### Scenario: A required sub-field left empty blocks submit

- GIVEN a sub-field with `validation.required`
- WHEN a row leaves it empty
- THEN submit is blocked and the row's field shows the error, the same way a top-level field does

#### Scenario: An edit form fills the rows from the record

- GIVEN an edit form whose loaded record holds the array
- WHEN the form opens
- THEN one row per entry is filled from it
