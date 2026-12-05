# record-notes-pickers Delta

**Status**: proposed
**Scope**: nextcloud-vue

## ADDED Requirements

### Requirement: Pickers above the text save on choice

With `pickers` the record-notes widget SHALL draw one select per picker above the text, labelled, showing the record's current value of that picker's field. Choosing a value SHALL PATCH only that field onto the record. A value the record holds that is not among the options SHALL stay shown as an option. Without `pickers` the widget SHALL render as before.

#### Scenario: PqContactMoment Onderwerp and Tweede onderwerp

- **GIVEN** a contact moment with `category` "uitschrijven" and pickers for `category` (Onderwerp) and `disposition_subject` (Tweede onderwerp)
- **THEN** two selects stand above the question, "Onderwerp" showing "Deregistratie: brief ontvangen"
- **WHEN** the agent picks "Afschermen woonadres" as Tweede onderwerp
- **THEN** a PATCH with only `{ "disposition_subject": "afschermen-woonadres" }` goes to the contact moment

#### Scenario: A stored value outside the options

- **GIVEN** a record whose `category` is "other-topic" and a picker whose options do not include it
- **THEN** the select shows "other-topic" as the chosen option
