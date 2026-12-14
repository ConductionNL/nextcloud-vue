# object-list-row-counts Specification

## Purpose

TBD - created by archiving change object-list-row-counts. Update Purpose after archive.

## Requirements

### Requirement: A widget list column can count related objects per row

A CnObjectListWidget column with `countFrom: { register, schema, filter? }` SHALL show for each shown row the total of that list, with every `@row.<field>` in `filter` replaced by that row's value. The shown rows SHALL be counted in one batch. A count of 0 SHALL read "None"; while a count is read, when a row token is empty, or when the count fails, the cell SHALL stay empty.

#### Scenario: role types say how often they are used

- GIVEN a role types list with a column `{ key: "inUse", countFrom: { register: "dossiq", schema: "role", filter: { roleType: "@row.id" } } }`
- WHEN the list shows two role types
- THEN one batch counts the roles of each role type
- AND each row shows its count, or "None" when no role uses it

#### Scenario: a failed count shows nothing

- GIVEN the count request fails
- THEN the cell stays empty instead of showing 0
