# index-page Delta

## ADDED Requirements

### Requirement: An endpoint index can page

An index over the `endpoint` source whose `sourceConfig` sets `pages: true` SHALL draw its pager, SHALL send the page as `limit` and `offset` (20 rows a page unless `sourceConfig.limit` sets another), and SHALL read the total at `totalPath`. Without `pages: true` it SHALL send no paging parameters it did not send before.

#### Scenario: The next page of an endpoint

- **GIVEN** an endpoint index with `pages: true` and `limit: 2` over an endpoint that answers 3 rows in all
- **WHEN** the reader goes to page 2
- **THEN** the page asks the endpoint for `limit=2&offset=2` and lists the third row
