# next-step-checklist-tokens Specification

## Purpose

TBD - created by archiving change next-step-checklist-tokens. Update Purpose after archive.

## Requirements

### Requirement: A what-now checklist item can name record fields and counts

A `nextStep` checklist item's `label` and `hint` SHALL take `{path}` tokens filled after translation, and MAY be a list
of candidates of which the first whose values are all present is shown. An item none of whose candidates fills SHALL be
left out of the card. `{path|plural:one:other}` SHALL write a number with the noun that agrees with it ("1 inschrijving",
"5 inschrijvingen").

#### Scenario: DqTender

- **GIVEN** a tender in evaluation whose stage source answers 5 submissions, 2 evaluators and 3 expected evaluators
- **AND** the items `["{@source.submissions|plural:inschrijving:inschrijvingen} ontvangen voor de sluiting op {sluiting|date}", "De inschrijvingen zijn ontvangen voor de sluiting"]` and `["{@source.evaluators} van de {@source.expectedEvaluators} beoordelaars hebben hun scores ingevuld", "De beoordelaars hebben hun scores ingevuld"]`
- **THEN** the card reads "5 inschrijvingen ontvangen voor de sluiting op 13 okt" and "2 van de 3 beoordelaars hebben hun scores ingevuld"

#### Scenario: No count yet

- **GIVEN** the same tender while its source is still reading, or after the read failed
- **THEN** the card reads the plain candidates

### Requirement: A what-now stage can read its counts from an endpoint

A `nextStep` stage, or the `nextStep` itself for every stage that names none, MAY declare `source` in the
`endpointSource` shape. The detail page and the `next-step` widget SHALL read it for the record's stage, with
`@objectId` and `@object.<field>` resolved, and SHALL expose its answer under `@source` to the item tokens and to
`doneWhen`. It SHALL be read again for another record, another stage, and after the record is saved.

#### Scenario: An item ticks on a count

- **GIVEN** the item `{ "doneWhen": { "field": "@source.submissions", "op": "gt", "value": 0 } }`
- **WHEN** the source answers 5 submissions
- **THEN** the item is done
