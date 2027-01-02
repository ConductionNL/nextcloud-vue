# index-sources Delta

## ADDED Requirements

### Requirement: An index page's tabs can each read their own source

An index page that declares `tabs` SHALL read, for the active tab, that tab's own `entitySource` or register and schema,
and SHALL draw that tab's columns. Row actions declared on the page SHALL work on every tab.

#### Scenario: Switching to a tab with another source

- **GIVEN** an index page with `tabs`, each tab with its own `entitySource` or register and schema and its own columns
- **WHEN** the user switches tabs
- **THEN** the list shows that tab's source and columns
- **AND** the page's shared row actions still work on its rows

### Requirement: An index page can list the union of several schemas

An index page that declares `sources` SHALL read every source, show their rows together in one sort order, and add a
type column and a type filter whose values name each row's source.

#### Scenario: Two schemas in one list

- **GIVEN** an index with `sources: [ {schema: a}, {schema: b} ]`
- **WHEN** it renders
- **THEN** rows of both schemas show, sorted together, with a type column and a type filter

### Requirement: An index page's sources can follow a route parameter

An index page whose sources are resolved from a route parameter SHALL read the sources again when that parameter
changes.

#### Scenario: Another catalog in the route

- **GIVEN** an index over the schemas a route param resolves (catalog to schema list)
- **WHEN** the route changes
- **THEN** the list follows

### Requirement: An index tab can read its own app endpoint

A `quickFilters` tab that carries `entitySource: "endpoint"`, its own `sourceConfig` (`url`, `rowsPath`, `refusedText`)
and its own `columns` SHALL, while it is active, be listed from that endpoint in those columns. A row action of type
`api-call` SHALL call its endpoint with the acted-on row and then read the active tab again. A tab whose endpoint answers
403 SHALL show its `refusedText` in place of the rows, and the other tabs SHALL stay reachable.

#### Scenario: Switching between two endpoint tabs

- **GIVEN** an index page whose `quickFilters` tabs each carry `entitySource: "endpoint"`, their own `sourceConfig` and `columns`
- **WHEN** the user switches tabs
- **THEN** the list reads that tab's endpoint and shows that tab's columns

#### Scenario: A row action refreshes the active tab

- **GIVEN** such a page with row `actions` of type `api-call`
- **WHEN** a row of either tab is acted on
- **THEN** the action calls the endpoint with that row and the list of the active tab refreshes

#### Scenario: A refused tab

- **GIVEN** an endpoint that answers 403
- **WHEN** its tab is active
- **THEN** the tab shows its `refusedText` in place of the rows

#### Scenario: A page that mixes its register with an endpoint tab

- **GIVEN** an index page with `register` and `schema` and one `quickFilters` tab that carries `entitySource: "endpoint"`
- **WHEN** a tab without its own source is active
- **THEN** the page lists the register's objects, and no object fetch runs while the endpoint tab is active

#### Scenario: Endpoint tabs with their own paging and search

- **GIVEN** two endpoint tabs where only one sets `pages: true` or `searchParam`
- **WHEN** the user switches between them
- **THEN** each tab is paged and searched as its own `sourceConfig` says

#### Scenario: Tabs that change after mount

- **GIVEN** a page whose `quickFilters` change after mount
- **WHEN** a new tab names its own endpoint
- **THEN** that tab reads its endpoint
