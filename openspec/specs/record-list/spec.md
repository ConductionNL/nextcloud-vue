# record-list Specification

## Purpose

How CnRecordListWidget draws a row: its pill, the pill's colour and the spacing of a side card row. First written by the change `record-list-pill-variant-when` (archived 2026-12-05).

## Requirements

### Requirement: A pill can take its colour from the row

A record-list pill MAY name `variantWhen`, a list of `{ when, variant }`. The first rule whose condition holds for the row
SHALL set the pill's colour, ahead of `colorMap` and the pill's own `variant`.

#### Scenario: A finished case

- **GIVEN** a case row with `isFinalStatus: true` and status "Afgehandeld"
- **AND** `variantWhen: [{ when: { field: "isFinalStatus", op: "eq", value: true }, variant: "success" }]`
- **THEN** its pill is green

### Requirement: A side row's pill and date stand 8px apart

In the board look, a side card row's pill and the date after it SHALL stand 8px apart.

#### Scenario: DqOrganisatie Lopende zaken

- **GIVEN** the board look and an open case row in the side card Lopende zaken
- **THEN** "Besluit" and "termijn 20 okt" are 8px apart
