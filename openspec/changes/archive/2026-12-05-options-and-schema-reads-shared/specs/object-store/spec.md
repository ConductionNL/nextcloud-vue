# object-store Delta: options-and-schema-reads-shared

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [options-and-schema-reads-shared](../../)

## Purpose

Two components of one page that ask the same thing at once cause one request.

## ADDED Requirements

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
