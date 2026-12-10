# object-data-widget Specification

## Purpose

TBD - created by archiving change data-widget-value-pill. Update Purpose after archive.

## Requirements

### Requirement: A field can show its value as a pill

A data widget field whose override carries `pill: { variantMap }` SHALL draw its shown value as a status pill, toned by
the variant `variantMap` names for the raw value, else the default tone. A field without `pill` SHALL stay text.

#### Scenario: A settled transaction

- **GIVEN** a transaction with status `settled`, labelled "Settled", and `pill: { variantMap: { settled: "success" } }`
- **WHEN** the data widget draws the status
- **THEN** it is a green "Settled" pill

### Requirement: A field can show its value as a link

A data widget field whose override carries `widget: 'link'` SHALL draw an http(s) value as a link that opens in a new
tab (`rel="noopener noreferrer"`), its text the shown value. Such a cell SHALL NOT be an inline editor; the form dialog
edits it. A value that is not an http(s) address SHALL stay text.

#### Scenario: A case handled elsewhere

- **GIVEN** a case whose `externalUrl` is `https://squit.example.org/zaak/42` and the override `externalUrl: { widget: 'link' }`
- **WHEN** the data widget draws 'Link to the work'
- **THEN** it is a link to that address that opens in a new tab, and clicking it opens no editor

### Requirement: A data card can keep its declared columns in the board look

With `fixedColumns: true` the data widget SHALL lay its fields out in exactly `columns` columns under the board look;
without it the board look SHALL keep fitting 200px columns.

#### Scenario: Two columns row by row

- **GIVEN** a data card with `columns: 2` and `fixedColumns: true`
- **WHEN** it renders in the board look
- **THEN** its grid SHALL be `repeat(2, minmax(0, 1fr))`

### Requirement: The inline picker offers an enum's labels

The data widget's inline select and multiselect SHALL list an enum value by its label (`enumLabels` from the schema
property or the field's override, translated), the same text the read view shows; the value written back SHALL stay the
stored code. A value without a label SHALL read as its code.

#### Scenario: Confidentiality picker on a case

- **GIVEN** a case field `confidentiality` with enum `openbaar, geheim` and override `enumLabels: { openbaar: "Public", geheim: "Secret" }`
- **WHEN** the user opens its inline editor
- **THEN** the options SHALL read "Public" and "Secret"
- **AND** choosing "Secret" SHALL write `geheim`
