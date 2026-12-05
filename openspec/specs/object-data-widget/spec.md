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

### Requirement: A data card can keep its declared columns in the board look

With `fixedColumns: true` the data widget SHALL lay its fields out in exactly `columns` columns under the board look;
without it the board look SHALL keep fitting 200px columns.

#### Scenario: Two columns row by row

- **GIVEN** a data card with `columns: 2` and `fixedColumns: true`
- **WHEN** it renders in the board look
- **THEN** its grid SHALL be `repeat(2, minmax(0, 1fr))`
