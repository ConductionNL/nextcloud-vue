## ADDED Requirements

### Requirement: A lines field fills its rows from a source when another answer changes

A `lines` field on a form page MAY declare `rowsFrom` with a source (`url`, or `register` and `schema`), an optional `params` or `filter` that may name `@answer.<key>`, and a `map` of sub-field key to the dot-path of the source record. The page SHALL show one row per source record with the mapped sub-fields filled and the other sub-fields empty, and SHALL read the source again when an answer it names changes. A list-valued answer SHALL read the source once per value. A row of a record that is still loaded SHALL keep the values the user entered, a row of a record that is no longer loaded SHALL be removed, a row of a newly loaded record SHALL be added, and a row the user added by hand SHALL stay. The record id that recognises a row SHALL NOT be sent on submit. A source that fails or answers nothing SHALL leave the field with the user's own rows, or its `minItems` empty rows, and the form usable.

#### Scenario: Picking two orders fills the lines
- GIVEN a form page with a multiple select `poIds` and a `lines` field with `rowsFrom` filtered on `@answer.poIds`
- WHEN the user picks two purchase orders
- THEN the lines field shows one row per source record of those orders, with the mapped sub-fields filled and the other sub-fields empty
- @e2e exclude a manifest form field in a component library, no app screen of its own; asserted by tests/components/CnFormPageRowsFrom.spec.js and tests/utils/rowsFrom.spec.js

#### Scenario: Edited rows survive a change of the picked orders
- GIVEN rows the user has already edited
- WHEN the picked orders change
- THEN rows of orders still picked keep the user's values, rows of removed orders go, and rows of added orders appear
- @e2e exclude a manifest form field in a component library, no app screen of its own; asserted by tests/components/CnFormPageRowsFrom.spec.js::reads the source again when the answer it names changes and tests/utils/rowsFrom.spec.js::merges

#### Scenario: A failing source leaves the form usable
- GIVEN a source that fails or answers nothing
- WHEN the answer changes
- THEN the field shows its empty state and the form stays usable
- @e2e exclude a manifest form field in a component library, no app screen of its own; asserted by tests/components/CnFormPageRowsFrom.spec.js::a source that answers nothing leaves an empty row and the form usable and tests/utils/rowsFrom.spec.js::a failing read gives no rows for that value and does not throw
