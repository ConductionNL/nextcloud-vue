# inline-help-first-sentence Specification

## Purpose

Keep a field's inline help from being cut off at an abbreviation.

## Requirements

### Requirement: An abbreviation does not end the inline help's first sentence

When a field description is shortened to its first sentence for inline help, a period after a known abbreviation SHALL NOT end the sentence. The known abbreviations SHALL include the Dutch `art`, `nr`, `bijv`, `o.a`, `i.v.m`, `m.b.t`, `ca` and `zgn` beside the English ones, and an opening bracket or quote before the abbreviation SHALL NOT hide it.

#### Scenario: A statute reference in brackets

- **GIVEN** the description "Which right under the AVG this case answers: inzage (art. 15), correctie (art. 16) or verwijdering (art. 17). The term is one month."
- **WHEN** the form shows its inline help
- **THEN** the help SHALL read up to and including "verwijdering (art. 17)."

### Requirement: An override that writes the help replaces the text behind the info button

When a form's field override sets `description` (an empty string included) and sets no `descriptionLong`, the field SHALL carry no long description from the schema, so the info button does not show the schema's data-model notes and an emptied help leaves no button. An override that sets `descriptionLong` SHALL keep it, and an override that does not touch `description` SHALL leave the schema's long description as it was.

#### Scenario: An emptied help leaves no info button

- **GIVEN** a schema property whose description is too long to show inline
- **WHEN** a form's override sets its `description` to an empty string
- **THEN** the field SHALL show neither inline help nor an info button
