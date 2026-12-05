# index-page Delta

## Purpose

A table cell can name the records that belong to a row (a case type's steps),
in their order, without a custom cell and without one request per row.

## ADDED Requirements

### Requirement: A column aggregate can list the related records

`CnDataTable` SHALL render a column whose `aggregate` has `op: "list"` and a
`field` as the `field` values of the related OpenRegister records, ordered by
`aggregate.sort` (numeric values compared as numbers), empty values left out,
joined by `aggregate.separator` (default `", "`). When `aggregate.where` holds
exactly one `"@self.<path>"` value, the component SHALL read every visible row
in one list request, with that key set to the list of the rows' values and
`_limit` set to `aggregate.limit` (default 500), and SHALL split the answer
per row on that key. Otherwise it SHALL read each row on its own. A row with no
related record SHALL read as a `max` aggregate with no value does.

#### Scenario: Steps of every case type in one request

- **GIVEN** a column with `aggregate: { schema: "statusType", op: "list", field: "name", sort: "order", where: { caseType: "@self.id" } }`
- **AND** the visible rows are case types t1, t2 and t3
- **WHEN** the table loads its aggregates
- **THEN** it sends one list request with `caseType` = [t1, t2, t3]
- **AND** t1's cell reads its status names in `order`, joined by ", "
- **AND** t3, which has no status types, reads "—"
- @e2e exclude request shaping and value mapping, covered by `tests/utils/rowAggregateList.spec.js`

#### Scenario: A filter without one row link

- **GIVEN** a list aggregate whose `where` reads two row fields
- **WHEN** the table loads its aggregates
- **THEN** each row is read with its own list request
- @e2e exclude request shaping, covered by `tests/utils/rowAggregateList.spec.js`
