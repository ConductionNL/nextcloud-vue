# api-errors Specification

## Purpose

TBD - created by archiving change conflict-shows-server-reason. Update Purpose after archive.

## Requirements

### Requirement: A conflict names the server's reason

`parseResponseError` SHALL use the human sentence a 409 response carries (`detail`, then `message`, then `error`; a value without a space is a machine slug and is skipped) as the error message, and SHALL fall back to "This <type> was modified by another user. Please reload." only when the body carries no sentence.

#### Scenario: A locked record says who locked it
- **GIVEN** OpenRegister answers 409 with `detail` "Cannot write to this object: it was frozen by admin on 2026-11-30T09:32:22+00:00. Unfreeze it before changing it."
- **WHEN** the error is parsed for a ticket
- **THEN** the message SHALL be that sentence

#### Scenario: A bare conflict keeps the race text
- **GIVEN** a 409 with an empty body, or only the slug `precondition-unmet`
- **WHEN** the error is parsed for a client
- **THEN** the message SHALL read "This client was modified by another user. Please reload."

### Requirement: A refusal names the server's reason

`parseResponseError` SHALL use the human sentence a 403 response carries (`detail`, then `message`, then `error`; a value without a space is a machine slug and is skipped) as the error message, and SHALL fall back to "You do not have permission to perform this action" only when the body carries no sentence.

#### Scenario: A refusal that says what to do instead
- **GIVEN** OpenRegister answers 403 to deleting an nc-organisation object with a sentence that says it cannot be deleted through the object API and to merge it instead
- **WHEN** the error is parsed
- **THEN** the message SHALL be that sentence

#### Scenario: A bare refusal keeps the permission text
- **GIVEN** a 403 with an empty body, or only a slug such as `forbidden`
- **WHEN** the error is parsed for a client
- **THEN** the message SHALL read "You do not have permission to perform this action"

@e2e exclude Asserted in tests/utils/errors.spec.js; the live journey is pipelinq tests/e2e/record-lock.spec.ts.
