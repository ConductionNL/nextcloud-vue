## ADDED Requirements

### Requirement: A search source can name an endpoint

A `CnSearchPage` source with a `url` SHALL be searched by a GET on that path under the Nextcloud root with `_search` and `_limit`, and its total SHALL be read from `total`, else `pagination.total`, else the number of rows returned.

#### Scenario: OpenCatalogi searches its federation
- **GIVEN** a search page with the source `{ url: "/apps/opencatalogi/api/federation/publications", limit: 20 }`
- **WHEN** the user searches "parkeren"
- **THEN** the page SHALL request that path with `_search=parkeren` and `_limit=20`
- **AND** a response with `pagination.total` 42 and two rows SHALL show "Showing 2 of 42 results."

### Requirement: A search result opens the page its route picks

A source's `route` SHALL be a page name that opens with the row's id, or a route object whose name is `name` or the `nameMap` entry for the row's `nameField` value (`*` for every other value; an entry may be a route object with its own `params` and `query`), with `params` and `query` filled from the row. A param without a value SHALL leave the result without a route; a query value without one SHALL be dropped.

#### Scenario: a local and a federated result
- **GIVEN** the route `{ nameField: "@self.directory", nameMap: { local: "PublicationDetail", "*": "FederatedPublication" }, query: { catalog: "{@self.catalogs.0.slug}" } }`
- **WHEN** the user clicks a result whose directory is `local` and whose first catalog is `woo`
- **THEN** the page SHALL open PublicationDetail with its id and `catalog=woo`
- **WHEN** the user clicks a result from `peer.example.nl` without a catalog
- **THEN** the page SHALL open FederatedPublication with its id and no query
