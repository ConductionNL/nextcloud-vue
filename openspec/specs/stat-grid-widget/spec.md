# stat-grid-widget Specification

## Purpose

TBD - created by archiving change stat-grid-tiles-box. Update Purpose after archive.

## Requirements

### Requirement: A stat grid can box its figures

A `stat-grid` with `tiles: "box"` SHALL draw each cell on a tile of its own on the hover ground, padded 10px 12px with
an 8px radius and 10px between tiles, its label and caption at 13px and its value at 17px, at the normal line height, the caption unclamped.
Without `tiles` the cells SHALL stay flat in the card.

#### Scenario: Facturatie

- **GIVEN** DqTenant's Facturatie grid with `columns: 4` and `tiles: "box"`
- **THEN** Oktober, Dit jaar, Verwacht dit jaar and Quota each sit on a grey tile, as the board draws them
