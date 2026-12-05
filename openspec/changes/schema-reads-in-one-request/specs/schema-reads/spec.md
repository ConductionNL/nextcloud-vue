# schema-reads

## ADDED Requirements

### Requirement: Schema reads asked together go out as one request

The object store SHALL send the schema reads it asks in the same task as one
`POST /api/schemas/reads` when two or more share the same headers (the request
token aside) and the instance's OpenRegister advertises
`openregister.platform.schemaReadBatch`, each read naming its schema and
register, and SHALL hand each caller the batched answer as its GET's answer:
a 2xx body is the schema, and a 404 is the GET's 404 for a type without a
schema fallback. A read that is alone, every read of a batch that fails or
answers malformed, a read the batch answers with any other status, a type
with a schema fallback that the batch answers 404, and every read on an
OpenRegister without the batch SHALL go out as its own GET, unchanged.

#### Scenario: a board's list widgets read their schemas together
- **GIVEN** an OpenRegister that advertises `schemaReadBatch`
- **WHEN** two list widgets read the schemas `case` of register `dossiq` and `ticket` of register `pipelinq` in the same task
- **THEN** one `POST /api/schemas/reads` SHALL carry both reads and each widget SHALL get its schema
- @e2e exclude {no screen of its own; covered by tests/utils/batchedSchemaReads.spec.js and the live board comparison}

#### Scenario: OpenRegister without the batch
- **GIVEN** an OpenRegister that does not advertise `schemaReadBatch`
- **WHEN** two schema reads are asked in the same task
- **THEN** each SHALL go out as its own GET
- @e2e exclude {capability contract; covered by tests/utils/batchedSchemaReads.spec.js}
