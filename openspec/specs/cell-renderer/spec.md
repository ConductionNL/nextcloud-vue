# cell-renderer Specification

## Purpose

TBD - created by archiving change cell-formatter-page-record. Update Purpose after archive.

## Requirements

### Requirement: A cell formatter can read the page record

An app cell formatter SHALL receive, after its options, the record of the detail page the table sits on as
`{ objectId, object }`; outside a detail page both SHALL be null.

#### Scenario: A field shown in the case list

- **GIVEN** a case type whose list columns include "bouwkosten"
- **WHEN** the Velden table formats the "In de lijst" cell of the field bouwkosten
- **THEN** the formatter reads the case type from its fifth argument and answers Yes

### Requirement: A switch cell can draw a checkbox whose state a formatter answers

A `switch` cell SHALL draw a checkbox when `widgetProps.type` is `checkbox`, and without a `checked` function SHALL take
its state from its formatter when the formatter answers true or false.

#### Scenario: DqZaaktypeVelden In de lijst

- **GIVEN** a switch cell with `type: "checkbox"` and a formatter that answers whether the field is in the case list
- **WHEN** the formatter answers true for Welstandsgebied
- **THEN** the cell draws a ticked checkbox
