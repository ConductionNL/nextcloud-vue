# index-page Delta

## Purpose

A table can show all its rows grouped in named sections at once, with the
columns aligned across sections, without a second table per group.

## ADDED Requirements

### Requirement: A table can show its rows in sections by a field

`CnDataTable` SHALL, when `rowGroups.field` is set and `reorderable` is off,
render the rows in sections by the value of that field, each section opened by
a head row spanning all columns. The head SHALL show the `titleField` (default
`title`) and `descriptionField` (default `description`) of the record whose
`keyField` (default `id`) equals the group value, and a meta line filled from
`metaTemplate` with that record plus `{count}`. The records SHALL come from
`rowGroups.groups`, else from one GET of `rowGroups.source.url` read at
`source.path` (default `results`). Sections SHALL follow the order of the
records, then groups no record describes (titled by their value), and the rows
without a value SHALL come last under `ungroupedTitle`. Within a section the
rows SHALL keep their order. `CnIndexPage` SHALL forward `config.rowGroups`.

#### Scenario: Case types per package

- **GIVEN** `rowGroups: { field: "package", source: { url: "/apps/x/api/packages" }, descriptionField: "summary", metaTemplate: "{count} types", ungroupedTitle: "Own" }`
- **AND** the endpoint returns packages a and b, in that order
- **AND** the rows hold two rows of b, one of a and one with an empty package
- **WHEN** the table renders
- **THEN** it shows a head "a" with a's summary and "1 types", then a's row
- **AND** then a head "b" with "2 types" and b's two rows
- **AND** last a head "Own" with the row without a package
- @e2e exclude section ordering and head text, covered by `tests/utils/rowGroupSections.spec.js`

#### Scenario: The source cannot be read

- **GIVEN** `source.url` answers with an error
- **WHEN** the table renders
- **THEN** each section is titled by its raw group value and the rows still show
- @e2e exclude failure path, covered by `tests/utils/rowGroupSections.spec.js`
