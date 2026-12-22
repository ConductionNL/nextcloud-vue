# board-tables Specification

## Purpose

TBD - created by archiving change board-detail-table-title-cells. Update Purpose after archive.

## Requirements

### Requirement: A detail card table names its rows in the link colour

In the board look, a detail page card's table SHALL draw each row's title cell at 14px in the link colour.

#### Scenario: sub-cases
- **THEN** "Zienswijze Aannemersbedrijf Van Wijk" reads 14px in the link colour

### Requirement: A detail card table with a strong row title names its rows in the main ink

In the board look, a table inside a detail page card whose list sets `rowTitle: "strong"` MUST draw its title column at 14px weight 600 in the main ink. The row MUST stay a link.

#### Scenario: the quote's lines

@e2e exclude Asserted in tests/css/lookBoardDetailTableTitleCells.spec.js; the pixel check against board PqOfferte covers the drawn table.

- GIVEN a quote page whose lines list sets `rowTitle: "strong"`
- WHEN the user opens the quote in the board look
- THEN each product name is 14px, weight 600, in the main ink
- AND clicking the row still opens the line
