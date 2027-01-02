# list-waits-for-its-schema Specification

## Purpose

TBD - created by archiving change list-waits-for-its-schema. Update Purpose after archive.

## Requirements

### Requirement: A list fetch waits for the schema the mount is loading

`useListView` SHALL NOT fetch its collection while the mount's schema request is still in flight: a refresh started in that window waits for it, so the store knows the facetable properties and asks for facets.

#### Scenario: Default filters applied before the schema arrived

- GIVEN the case list mounts and its schema request is slow
- WHEN a watcher refreshes the list before the schema has arrived
- THEN the list request is sent after the schema arrived, with `_facets=extend`, and the side panel draws its filters with counts

### Requirement: The mount's first page goes out beside the schema

`useListView` SHALL send the mount's first page in the same tick as the schema request, not after it, so a list whose register and schema are known does not wait a round trip before asking for its rows. The first page asks for facets when an earlier visit recorded that the schema has facetable properties, and not otherwise; when the schema then contradicts that, the page is read again with the right facets. The list stays loading until the schema and the first page are both in.

#### Scenario: A first visit reads the rows beside the schema

- GIVEN a browser that has never opened this register and schema
- WHEN the index page mounts
- THEN the list request starts before the schema request has answered
- AND the page shows its rows once both have answered, with the columns from the schema

