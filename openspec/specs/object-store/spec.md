# object-store Specification

## Purpose

A record the page is already reading whole is not read again for its label.

## Requirements

### Requirement: A label lookup reuses a whole-row read in flight

The object store SHALL offer `trackWholeRowRead(read)`: while `read` runs it SHALL count as a whole-row read in flight (`knownRowsSettled` waits for it), and the row or rows it answers SHALL be remembered by object id like the rows of an options read (`knownRow`). A read that fails SHALL remember nothing and SHALL stop counting as in flight. CnDetailPage SHALL hand each record read of its `visibilityContext` to it, so a reference-label lookup of the same record (a `resolve` header pill) takes its label from that row instead of asking the server.

#### Scenario: a dossiq case page

- **GIVEN** a case page whose `visibilityContext` names the case type and whose header pill resolves the case type's title
- **WHEN** the page loads the case
- **THEN** the case type is read once, whole
- **AND** the pill shows the case type's title from that read

### Requirement: An edit writes only the keys it changed

A library edit save of an existing object SHALL send a PATCH carrying only the keys whose value differs from the object as it was loaded. It SHALL send nothing when nothing changed. A key the form does not show SHALL keep its stored value.

#### Scenario: A status form without capacity

- **GIVEN** a status with `capacity: 5`, edited in a form that shows only `name` and `order`
- **WHEN** the reader renames it and saves
- **THEN** the request is a PATCH with `{ name }` only, and the status keeps `capacity: 5`

#### Scenario: Nothing changed

- **WHEN** the reader saves a form without changing anything
- **THEN** no request is sent
