# store Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [ref-labels-read-known-rows](../../)

## ADDED Requirements

### Requirement: A reference lookup reads rows the store already fetched

The object store SHALL remember, by object id and for at most two minutes, the whole rows an options read fetched (a
read without `_fields`). The memory SHALL be shared by the stores of one pinia and dropped on every write through one
of them. A reference label or colour lookup SHALL answer an id from a remembered row that carries the asked field, and
SHALL request only the ids it cannot answer that way.

#### Scenario: dossiq Cases badge colours

- GIVEN dossiq read every case type and status type in full through its own store
- WHEN the case list renders its Type and Status badges with `resolve.colorField: colour`
- THEN no `_ids=..&_fields=colour` request is sent for those types
- AND every badge shows the same colour as before

#### Scenario: A write

- GIVEN remembered rows
- WHEN any object is saved, patched or deleted through a store of that pinia
- THEN no remembered row answers a lookup any more
