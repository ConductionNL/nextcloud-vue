# index-query-presets Specification

## Purpose

TBD - created by archiving change query-preset-row-route. Update Purpose after archive.

## Requirements

### Requirement: A query preset can name the page its rows open

A query preset MAY carry `rowRoute`. While the preset applies, the index page SHALL open a row on that page, and
without the preset the page's own `rowRoute` SHALL apply.

#### Scenario: Organisations open on the organisation page
- **GIVEN** a Clients page with `rowRoute: ClientDetail` and a preset `{ match: { type: organization }, rowRoute: OrganisationDetail }`
- **WHEN** the list opens with `?type=organization` and the user clicks a row
- **THEN** the row SHALL open `OrganisationDetail`
