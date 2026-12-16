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

#### Scenario: Clearing a key the read left out

- **GIVEN** a consumer read without its write-only `authorizationConfiguration`
- **WHEN** the edit sets `authorizationConfiguration: null` and saves
- **THEN** the PATCH carries `authorizationConfiguration: null`
- **AND** a key the edit leaves out (or sets `undefined`) is still not sent

### Requirement: The same options list asked twice at once is read once

`fetchCollectionForOptions(type, params)` SHALL share a read that is still running for the same base URL, register, schema, schema fallback and params, in the same pinia. Each caller SHALL get its own copy of the rows. A read that has settled SHALL NOT be reused: the next call SHALL read again.

#### Scenario: two reference selects on pipelinq's Sales dashboard

- **GIVEN** two selects whose options are the first 20 clients
- **WHEN** both are created in the same render
- **THEN** `objects/pipelinq/client?_limit=20` is requested once
- **AND** both selects list the same clients

### Requirement: A schema read outside the store is shared with it

The store module SHALL export `readSchemaShared(register, schema, read)`. A read of the same register and schema still in flight in the store's shared schema reads (its own `fetchSchema`, or another `readSchemaShared`) SHALL be reused; otherwise `read` SHALL run and be shared with the store's `fetchSchema`. The caller SHALL get its read's own answer or rejection; the store SHALL see null for a failed read and SHALL NOT keep it. CnObjectListWidget SHALL read its schema through it.

#### Scenario: a list and a form on pipelinq's Sales dashboard

- **GIVEN** a ticket list widget and a contact-moment form widget for tickets
- **WHEN** the dashboard loads
- **THEN** `schemas/ticket?register=pipelinq` is requested once

### Requirement: Registering an object type adds its keys in place

`registerObjectType(slug, ...)` SHALL add the type's entry to each of the store's per-type maps without replacing the
maps, so registering N types costs work linear in N. The type's initial state SHALL be the same as before (empty
collection and objects, not loading, no error, page 1 of 1 with limit 20, no search term, schema/register null, empty
facets and lenses), re-registering a type SHALL start its state again, and anything reading the maps SHALL update.

#### Scenario: an app registers seventy types at boot
- **GIVEN** a store with one registered type
- **WHEN** seventy more types are registered
- **THEN** every map SHALL be the same object as before, holding 71 keys
- @e2e exclude {store internals; covered by tests/store/useObjectStoreRegisterInPlace.spec.js}
