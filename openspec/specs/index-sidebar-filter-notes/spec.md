# index-sidebar-filter-notes Specification

## Purpose

TBD - created by archiving change index-sidebar-filter-notes. Update Purpose after archive.

## Requirements

### Requirement: A filter can carry a note and be a switch

`filtersFromSchema` SHALL carry a property's `facetNote` as the filter's `note`, and `inputControl: "switch"` SHALL make a filter of type `switch` with `switchLabel` (else the title). The index sidebar SHALL draw a `note` as a muted line under the filter, and a `switch` filter as a switch with its words: switching on SHALL emit the values `['true']`, switching off none.

#### Scenario: A note shows under its filter

- **GIVEN** a property with `facetNote`
- **THEN** the index sidebar shows the note as a muted line under that filter

#### Scenario: A switch filter emits true or nothing

- **GIVEN** a property with `inputControl: "switch"` and `switchLabel`
- **WHEN** the person switches it on
- **THEN** the filter emits the values `['true']`
- **AND** switching it off emits none
