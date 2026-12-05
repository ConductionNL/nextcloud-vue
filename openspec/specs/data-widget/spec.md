# data-widget Specification

## Purpose

A record's facts can read as the form the board draws.

## Requirements

### Requirement: A data card can draw its values as inputs with a hint

A data widget with `fieldLook: "input"` SHALL draw each value as an input box under its label, and a click SHALL still
edit the field in place. A field whose override has a `hint` SHALL show it, translated, as a muted line under the value.

#### Scenario: Board PqOfferte

- **GIVEN** the quote's title with the hint "Printed on the PDF"
- **WHEN** the Quote card draws its fields with `fieldLook: "input"`
- **THEN** the title reads in an input box with "Staat op de pdf" under it, and a click edits it

### Requirement: A data widget field can read a date the board way

A data widget field override with `format: 'date'` SHALL show the board's short date, and `format: 'date-long'` SHALL show it with the year.

#### Scenario: case data
- **THEN** Startdatum reads "3 okt 2026"

### Requirement: A term reads in words with its extension

A data widget field or a facts entry with `format: 'duration'` SHALL show a one-unit ISO-8601 period in words, reading a whole number of weeks given in days as weeks. With `extendBy`, an extension period the object holds SHALL follow as "{term}, extendable by {extension}", with the extension's unit left out when it matches the term's. A value that is not a one-unit period SHALL be shown as stored.

#### Scenario: a Woo term
- **GIVEN** a case with statutoryTerm `P28D` and statutoryExtension `P14D`
- **THEN** the row reads "4 weken, te verdagen met 2"

#### Scenario: no extension
- **THEN** the row reads "4 weken"
