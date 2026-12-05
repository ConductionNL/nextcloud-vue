# form-dialog Specification (delta)

## ADDED Requirements

### Requirement: A form takes a layout served for a chosen value

CnFormDialog SHALL accept `layoutFrom` with a field `key` and a `handler`. Whenever the form's `key` field holds a new
value, the dialog SHALL call the handler with that value and the form's data, and SHALL lay the answered per-field
overrides over `fieldOverrides`, key by key, so the answer's `order`, `section` and `label` decide where and under which
heading each field is drawn. An empty value, a null answer, an unknown handler or a failed call SHALL leave the form as
`fieldOverrides` built it, and an answer for an earlier value SHALL never replace the layout of a later one. An
`open-form` action's `layoutFrom` SHALL reach the dialog.

#### Scenario: The chosen case type brings its layout
- **GIVEN** a create form with `layoutFrom: { key: "caseType", handler: "servedLayout" }`
- **WHEN** the handler picks a case type whose layout puts `requester` first under "Applicant"
- **THEN** the form draws the heading "Applicant" with the requester field first

#### Scenario: Nothing answers
- **GIVEN** the same form while the layout handler answers null or fails
- **WHEN** a case type is picked
- **THEN** the fields keep the order and headings `fieldOverrides` gives them
