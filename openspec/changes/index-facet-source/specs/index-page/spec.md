## ADDED Requirements

### Requirement: An index page can take its facets from an endpoint

An index page with `facetSource` SHALL read the endpoint once and offer its dimensions with counts in the facet sidebar, and ticked values SHALL narrow the rows to the ids they match.

#### Scenario: the page loads with a facet source
- **GIVEN** an index page with `facetSource` naming an endpoint that returns dimensions with counts and matched ids
- **WHEN** the page loads
- **THEN** the facet sidebar SHALL show the dimensions with their counts next to the list

#### Scenario: the user ticks a facet value
- **GIVEN** a page showing rows 1, 2 and 3 where the value 2026 matches row 3
- **WHEN** the user ticks 2026
- **THEN** only row 3 SHALL show
- **AND** the counts of the other values SHALL be recalculated for the visible rows

#### Scenario: the endpoint cannot be read
- **GIVEN** an index page whose `facetSource` endpoint fails
- **WHEN** the page loads
- **THEN** the sidebar SHALL offer no facets
- **AND** every row SHALL still show

### Requirement: An index page can declare its filters

An index page with `declaredFilters` SHALL offer each declared filter (search, year, number range, date range) in its side panel, narrow the list with it and keep it in the address.

#### Scenario: the user sets a declared filter
- **GIVEN** an index page with `declaredFilters` declaring a year and an amount range
- **WHEN** the user sets them
- **THEN** the side panel SHALL show a year filter and an amount filter with a from and a to
- **AND** the list SHALL narrow and the filters SHALL stay in the address

#### Scenario: the side panel is switched off
- **GIVEN** an index page with `declaredFilters` and `sidebar.enabled` false
- **WHEN** the page loads
- **THEN** the side panel SHALL stay off
