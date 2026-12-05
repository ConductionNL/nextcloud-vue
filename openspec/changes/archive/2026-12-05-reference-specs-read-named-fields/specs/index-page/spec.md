# index-page Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [reference-specs-read-named-fields](../../)

## ADDED Requirements

### Requirement: A reference look-up builds only the fields it reads

An index page that looks up the referenced register and schema of its reference columns, its looked-up pills or its
Active-line filters SHALL build the schema fields of those keys only, not of every property of the schema. The specs it
derives SHALL be the same as when every field is built.

#### Scenario: dossiq Cases with two reference columns

- GIVEN the dossiq case schema with 236 properties
- AND a Cases list whose Case type and Status columns name a `labelField`
- WHEN the page renders
- THEN the reference look-up builds the fields of those two keys only
- AND the columns read their labels from the same referenced schemas as before
