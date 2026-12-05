# transition-inputs Specification

## Purpose

TBD - created by archiving change days-input-as-date. Update Purpose after archive.

## Requirements

### Requirement: A days input can be set as a date

A transition input with `dateField` SHALL draw an editable date under it whose value is today plus the input's days. A
chosen date SHALL set the days to the whole days from today, at least 1. Without days the date SHALL be empty.

#### Scenario: suspend a case until a date
- **GIVEN** the suspend act with days 14 on 7 Oct
- **WHEN** the handler changes "De zaak komt terug op" from 21 Oct to 27 Oct
- **THEN** the days become 20 and the act posts 20 days

### Requirement: An input can name a sub-field by a dotted path

Transition inputs whose `field` is a dotted path `parent.child` SHALL be drawn as one object input on `parent` that asks
exactly those children, in their declared order. A child SHALL be required when its own input says `required: true`,
and SHALL carry its own input's `label` when it gives one. The form SHALL send the parent as one object.

#### Scenario: MAS route required, note optional
- **GIVEN** inputs `[{ field: "municipalityFeedback.masRoute", required: true }, { field: "municipalityFeedback.note" }]`
- **THEN** the dialog shows the two fields and cannot be confirmed until the MAS route is filled
