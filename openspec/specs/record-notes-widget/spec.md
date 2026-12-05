# record-notes-widget Specification

## Purpose

TBD - created by archiving change record-notes-actions. Update Purpose after archive.

## Requirements

### Requirement: A notes field can send its text with an action

CnRecordNotesWidget SHALL draw `content.actions` as buttons under the text, `variant: "primary"` filled and any other outlined, each with its `icon`. A button SHALL be disabled while the text is empty or an action runs. Clicking SHALL send `request.body` to `request.url` (tokens resolved, default POST), with `{text}` in a body value replaced by the typed text. On success the text SHALL clear, the status line SHALL read the action's `doneText` and the page SHALL refresh; on a refusal the status line SHALL show the server's message and the text SHALL stay. An action with `visibleWhen` SHALL show only while it holds on the record. An action MAY name `requests` instead of `request`: they SHALL be sent in order, each only while its `when` holds on the record, and the first refusal SHALL stop the rest; the page SHALL refresh when any of them went through. With `autosave: false` the text SHALL not be written to the record as it is typed.

#### Scenario: Finishing a callback task

- **GIVEN** the task's card "Deze taak afronden" with `autosave: false` and the actions "Poging vastleggen" (`/apps/pipelinq/api/callbacks/@objectId/attempts`, body `{ result: "{text}" }`) and "Afronden" (`.../complete`, body `{ resultText: "{text}" }`)
- **WHEN** the agent writes "Afvalpas opnieuw aangemeld" and clicks Afronden
- **THEN** the widget posts `{ resultText: "Afvalpas opnieuw aangemeld" }` to the task's complete route, writes nothing while typing, and the page refreshes

#### Scenario: The server refuses

- **GIVEN** the same card
- **WHEN** the complete route answers 403 "You are not assigned to this task"
- **THEN** the card shows that sentence and keeps the text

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
