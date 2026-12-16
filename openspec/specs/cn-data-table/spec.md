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

### Requirement: Every backed column sorts by default

When `CnDataTable` has a schema, a column backed by a stored, non-object
schema property SHALL sort, whether or not it declares `sortable`. A column
with `sortable: false` SHALL NOT sort. A computed column (`aggregate`,
`compute`, `computed`, `virtual`) and a column without a backing property
SHALL NOT sort unless it declares `sortable: true`. Without a schema, only
`sortable: true` SHALL make a column sort.

#### Scenario: An object-form manifest column sorts

- **GIVEN** a schema with property `title` and a column `{ key: "title", label: "Title" }`
- **WHEN** the person clicks the Title header
- **THEN** the table SHALL emit `sort` with `{ key: "title", order: "asc" }`

#### Scenario: A widget column without a property does not sort

- **GIVEN** a column `{ key: "openDeals", widget: "badge" }` and no property `openDeals`
- **THEN** its header SHALL NOT be sortable

### Requirement: Every backed column filters from its header

With `filterable` set, every column that can filter SHALL show a filter
button in its header, labelled "Filter {column}". The panel SHALL fit the
column: enum (with `x-enum-labels`) as checkboxes, boolean as yes, no or any,
number and date as from and to, a reference (`$ref` or `fkResolve`) as a
searchable list of the referenced objects, and text as equals. A column with
`filterable: false` SHALL have no button. `CnIndexPage` SHALL pass
`filterable` by default; `headerFilters: false` SHALL turn it off for a page.

Opening the panel SHALL NOT sort. Escape SHALL close it without applying and
return focus to the button. An active filter SHALL show as a filled icon and
an "active" label on the button, and as a removable chip above the table.

#### Scenario: Filtering a status column

- **GIVEN** an enum column Status with values open and won
- **WHEN** the person opens its filter, ticks Won and applies
- **THEN** the table SHALL emit `column-filter` with `{ key: "status", params: { status: ["won"] } }`

#### Scenario: Removing a filter from its chip

- **GIVEN** an active filter `status: ["open"]`
- **WHEN** the person clicks the chip's remove button
- **THEN** the table SHALL emit `column-filter` with `{ status: [] }`

### Requirement: A header filter speaks the sidebar's query language

A header filter SHALL produce entries of the facet sidebar's active-filter
map: `key: [values]` for equality and any-of, `key[gte]` and `key[lte]` for a
range. `CnIndexPage` SHALL apply all entries of one column together, with
one fetch and one route update, so the filter persists in the route query
like `_order`.

#### Scenario: A range applies as one change

- **GIVEN** a self-fetching index page with `value[lte]: ["9"]` active
- **WHEN** the person sets Value from 5 with no upper bound
- **THEN** the active filters SHALL hold `value[gte]: ["5"]` and no `value[lte]`
- **AND** the page SHALL fetch once and update the route once

### Requirement: REQ-DT-AUD-001 Header filters on every table whose columns are known

`CnIndexPage` SHALL show header filters on every self-fetching table, on any table
with a schema, and on a host-fed table whose host listens for `filter-change`.
Without a schema a column SHALL filter by its hints: an `fkResolve` widget as a
reference, a `type` or `format` as number, date or yes/no, and any other plain key as
text on contains (`key[like]`). A path, a metadata key, a computed column and
`filterable: false` SHALL get no filter.

#### Scenario: A manifest page whose schema did not resolve

- **GIVEN** a products index with columns `name` and `barcode` and no resolved schema
- **WHEN** the table renders
- **THEN** each of those headers SHALL offer a filter, and filtering `name` on "acme" SHALL send `name[like]=acme`

### Requirement: A column filter can ask for an empty value

A column that sets `filterEmpty` to a label (for example "Unassigned" on an
owner column) SHALL show a checkbox with that label in its header filter,
when the filter is a text, list or reference filter. Checked, the filter SHALL
put the facet sidebar's missing-value marker on `{key}` (which the list sends
as `{key}_isnull=true`, as the sidebar's "no value" does) and clear the
column's own term or values, and the term box or value checkboxes SHALL be
disabled while it is checked. Unchecked or cleared, it SHALL empty `{key}`; a
text column that offers the choice owns `{key}` as well as `{key}[like]`. A number, date, yes/no or
related-row filter SHALL NOT show the choice. A column without `filterEmpty`
SHALL behave as before.

#### Scenario: Unassigned leads

- **GIVEN** an Owner column `{ key: "assignee", filterEmpty: "Unassigned" }`
- **WHEN** the person checks Unassigned in its header filter and applies
- **THEN** the table SHALL emit `column-filter` with `{ "assignee[like]": [], "assignee": ["__cn_missing__"] }`
- **AND** the list request SHALL carry `assignee_isnull=true`
- **AND** the filter SHALL show as active, and reopening it SHALL show Unassigned checked

#### Scenario: A range filter has no empty choice

- **GIVEN** a number column with `filterEmpty`
- **THEN** its header filter SHALL show only From and To

### Requirement: A text header filter matches on contains

A text column's header filter SHALL send the trimmed term as
`{key}[like]` (one term as `{key}[like]=term`, several as
`{key}[like][]=a&{key}[like][]=b`), with the raw term URL-encoded and no
wildcards added by the library. An empty term SHALL clear the filter. The
panel SHALL label the box "Contains". The header filter SHALL read its state
from `{key}[like]` only, so an exact `key=value` filter set by the facet sidebar
or a fixed filter keeps its meaning and is not shown or cleared by the header.

#### Scenario: A partial name filters the list

- **GIVEN** a text column Title
- **WHEN** the person types " acme " in its header filter and applies
- **THEN** the table SHALL emit `column-filter` with `{ key: "title", params: { "title[like]": ["acme"] } }`
- **AND** the request SHALL carry `title%5Blike%5D=acme`

#### Scenario: Special characters reach the server raw

- **WHEN** the term is `50% off`
- **THEN** the request SHALL carry `title%5Blike%5D=50%25+off` and the library SHALL add no `%` of its own

#### Scenario: An exact sidebar filter is not the header's

- **GIVEN** the active filters hold `title: ["Acme"]` from the facet sidebar
- **THEN** the Title header filter SHALL show as inactive with an empty box
- **AND** clearing the header filter SHALL emit only `{ "title[like]": [] }`

#### Scenario: The panel says what it does

- **WHEN** the person opens a text column's filter
- **THEN** the box SHALL be labelled "Contains"
