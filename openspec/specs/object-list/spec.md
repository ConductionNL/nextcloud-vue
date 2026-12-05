# object-list Specification

## Purpose

TBD - created by archiving change bleed-table-row-menu-fits. Update Purpose after archive.

## Requirements

### Requirement: A row menu fits in a bleed card table

In the board look a row menu in the last column of an edge-to-edge card table SHALL fit inside the card.

#### Scenario: objects on a case
- **THEN** each row's menu button is drawn whole, inside the card's right edge

### Requirement: A formatter column reads the schema's enum labels

A list column that names a `formatter` and states no enum SHALL carry the schema property's `enum` and enum labels to
its cells, so a formatter that prints an enum's label finds it.

#### Scenario: PqProject Taken in deze cyclus

- **GIVEN** a status column `{ widget: "badge", formatter: "enumLabel" }` on a schema whose status has `x-enum-labels`
- **THEN** the pills read "In behandeling" and "Klaar", not "inProgress" and "closed"
