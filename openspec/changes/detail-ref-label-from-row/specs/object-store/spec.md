# object-store Delta: detail-ref-label-from-row

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [detail-ref-label-from-row](../../)

## Purpose

A record the page is already reading whole is not read again for its label.

## ADDED Requirements

### Requirement: A label lookup reuses a whole-row read in flight

The object store SHALL offer `trackWholeRowRead(read)`: while `read` runs it SHALL count as a whole-row read in flight (`knownRowsSettled` waits for it), and the row or rows it answers SHALL be remembered by object id like the rows of an options read (`knownRow`). A read that fails SHALL remember nothing and SHALL stop counting as in flight. CnDetailPage SHALL hand each record read of its `visibilityContext` to it, so a reference-label lookup of the same record (a `resolve` header pill) takes its label from that row instead of asking the server.

#### Scenario: a dossiq case page

- **GIVEN** a case page whose `visibilityContext` names the case type and whose header pill resolves the case type's title
- **WHEN** the page loads the case
- **THEN** the case type is read once, whole
- **AND** the pill shows the case type's title from that read
