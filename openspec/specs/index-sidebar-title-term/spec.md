# index-sidebar-title-term Specification

## Purpose

TBD - created by archiving change index-sidebar-title-term. Update Purpose after archive.

## Requirements

### Requirement: The side panel title is the shown title

The index side panel SHALL be titled with the page title as the header shows it, with `{term}` filled.

#### Scenario: The search page
- **GIVEN** the title "Zoeken: {term}" and the term Lindelaan
- **THEN** the side panel SHALL be titled "Zoeken: Lindelaan"
