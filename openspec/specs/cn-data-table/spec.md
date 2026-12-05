# cn-data-table Specification

## Purpose

TBD - created by archiving change aggregate-from-endpoint. Update Purpose after archive.

## Requirements

### Requirement: a column aggregate can be read from the host app's endpoint

A column with `aggregate.endpoint` and `aggregate.key` MUST read its values in one request for the visible rows, sending each row's `key` field as `keys`, and MUST show 0 for a row the answer does not name. The column MUST NOT be drawn while `aggregate.requiresApp` is not installed, and MUST NOT be drawn after the endpoint answers `available: false`.

#### Scenario: open tickets per organisation
- GIVEN rows with master entities m1 and m2 and a row without one
- WHEN the endpoint answers `{ available: true, values: { m1: 1 } }`
- THEN the cells read 1, the zero label and the zero label, after one request

#### Scenario: pipelinq is not installed
- GIVEN `requiresApp: "pipelinq"` and no pipelinq
- THEN the column is not drawn and nothing is asked

### Requirement: a header filter can work on a nested field or on the field a column names

A column whose key is a dotted path through object properties MUST filter that nested field under its dotted name, with the kind taken from the nested property. A column with `filterField` MUST filter that stored field instead of its key. This MUST also apply to a computed column, which otherwise has no filter.

#### Scenario: Plaats on the organisations list
- GIVEN a column `address.place` and a schema whose `address` object has a string `place`
- WHEN the user filters it on "zuid"
- THEN the request carries `address.place[like]=zuid`

#### Scenario: a computed count that names its stored field
- GIVEN an `aggregate` column with `filterField: "openCaseCount"`, an integer property
- THEN its header offers a from-to number filter on `openCaseCount[gte]` / `openCaseCount[lte]`

#### Scenario: a computed column that names no field
- GIVEN an `aggregate` column without `filterField`
- THEN its header has no filter

### Requirement: an aggregate column can filter through its related rows

An `aggregate` column with `aggregate.filterable: true`, whose `where` links one field to `@self.id`, MUST filter with `_related[<schema>][<link>]`. A count MUST offer Any and Yes only, and Yes MUST send the other `where` entries as the block's conditions. A `max` over `field` MUST offer a date range on `_related[<schema>][<link>][<field>]`.

#### Scenario: organisations with open cases
- GIVEN "Open cases" counting `case` rows where `requester` is `@self.id` and `isFinalStatus` is false
- WHEN the user picks Yes
- THEN the request carries `_related[case][requester][isFinalStatus]=false`

#### Scenario: last contact since a date
- GIVEN "Last contact" as the max of `contactmoment.startTime` where `contact` is `@self.id`
- WHEN the user sets from 2026-10-01
- THEN the request carries `_related[contactmoment][contact][startTime][gte]=2026-10-01`

### Requirement: A table can sort and filter the rows it holds

CnDataTable SHALL accept `localHeaders`. With it, a header sort SHALL order the `rows` the table was given by the first
sort key, and a header filter SHALL keep the rows that match it, both in the browser and without a host passing the
state back. The table SHALL still emit `sort` and `column-filter`. Without it, the table SHALL show `rows` as given.

#### Scenario: Board PqBeheerMarketing

- **GIVEN** a mail transports table with `localHeaders` and `filterable`, holding three transports
- **WHEN** the admin filters Kind on "smtp"
- **THEN** only the smtp transport shows, with a chip that clears the filter

#### Scenario: Sorting by name

- **GIVEN** the same table
- **WHEN** the admin clicks the Name head twice
- **THEN** the rows run A to Z, then Z to A, and the head's `aria-sort` follows

### Requirement: A host that lists the active filters itself turns the table chips off

CnDataTable SHALL draw its active header filters as chips unless `filterChips` is false. CnIndexPage SHALL pass `filterChips: false` in the board look, whose Active line lists the same filters. The header's filter button SHALL keep its active mark either way.

#### Scenario: Contracts in the board look
- GIVEN the contracts index filtered on status from its defaults
- WHEN the board look renders it
- THEN the Active line shows the status chip and the table card shows none
