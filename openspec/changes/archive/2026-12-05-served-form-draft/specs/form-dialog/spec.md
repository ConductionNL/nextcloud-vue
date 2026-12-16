# form-dialog Specification (delta)

## ADDED Requirements

### Requirement: A create form offers a draft served for a chosen value

CnFormDialog SHALL accept `draftFrom` with a field `key` and a `handler`. Whenever the `key` field of a create form holds
a new value, the dialog SHALL call the handler with that value and the form's data, and SHALL offer the answered
`values` in its draft note with Restore and Discard. The dialog SHALL NOT apply a served draft without Restore, and
Discard SHALL only withdraw the offer. A draft this browser kept SHALL be offered first. An empty value, a null answer,
an answer without values, an unknown handler or a failed call SHALL offer nothing, an answer for an earlier value SHALL
never replace the offer for a later one, and an edit form SHALL NOT ask. An `open-form` action's `draftFrom` SHALL reach
the dialog.

#### Scenario: The chosen case type has a draft
- **GIVEN** a create form with `draftFrom: { key: "caseType", handler: "servedDraft" }`
- **WHEN** a case type is picked for which the handler answers `{ values: { title: "Half-written" } }`
- **THEN** the form offers the draft, the title stays empty, and Restore fills it with "Half-written"

#### Scenario: Nothing answers
- **GIVEN** the same form while the handler answers null or fails
- **WHEN** a case type is picked
- **THEN** no draft is offered
