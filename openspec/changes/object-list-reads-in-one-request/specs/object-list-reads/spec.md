# object-list-reads

## ADDED Requirements

### Requirement: Object list reads asked together go out as one request

The library SHALL send the OpenRegister object list GETs an app asks through
its `@nextcloud/axios` client in the same task as one
`POST /api/objects/reads` when two or more are asked and the instance's
OpenRegister advertises `openregister.platform.objectReadBatch`, each read
carrying the query string its GET would send, and SHALL hand each caller the
answer's body, status and read headers as its GET's response. A read the
batch does not answer with a 2xx status, a read that is alone, a read with
request headers of its own, an abort signal or a non-JSON response type,
every read of a batch that fails and every read on an OpenRegister without
the batch SHALL go out as its own GET, unchanged.

#### Scenario: a dashboard's widgets read their lists together
- **GIVEN** an OpenRegister that advertises `objectReadBatch`
- **WHEN** two widgets ask `GET objects/crm/lead?_limit=3` and `GET objects/crm/deal?_limit=1&stage=won` in the same task
- **THEN** one `POST /api/objects/reads` SHALL carry both reads and each widget SHALL receive the body of its read

#### Scenario: lists in the page's language
- **WHEN** widgets ask list reads in the same task, two carrying `_lang=nl`, two carrying no `_lang` and one carrying `_lang=en`
- **THEN** the two `_lang=nl` reads SHALL go out as one `POST /api/objects/reads?_lang=nl`, the two without as one `POST /api/objects/reads`, and the `_lang=en` read, alone in its group, as its own GET
- @e2e exclude {request shape; covered by tests/utils/batchedObjectReads.spec.js}

#### Scenario: a refused read
- **WHEN** the batch answers a read with 422 `batchable: false`
- **THEN** that read SHALL be sent as its own GET and its widget SHALL receive the GET's answer
