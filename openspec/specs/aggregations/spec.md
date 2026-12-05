# aggregations

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [aggregate-metadata-filter-keys](../../changes/archive/2026-12-05-aggregate-metadata-filter-keys/)

## Purpose

Requirements first introduced by the `aggregate-metadata-filter-keys` change.

## Requirements

### Requirement: An aggregation filter can name a metadata field

An aggregation request SHALL send a filter on `@self[<field>]` or `@self.<field>` as the endpoint's `_<field>` column.

#### Scenario: Not changed in 14 days

- **GIVEN** a count with filter `{ "@self[updated][lt]": "2026-10-14" }`
- **THEN** the request carries `filter[_updated][lt]=2026-10-14`
