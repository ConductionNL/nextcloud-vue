# object-list-reads Specification

## Purpose

TBD - created by archiving change batched-read-refusal-is-the-answer. Update Purpose after archive.

## Requirements

### Requirement: A read the batch refuses for good is not sent again

When OpenRegister's batch read answers a read with 400, 403, 404 or 410, not marked `batchable: false`, the library
SHALL hand that answer to the caller as its GET's answer (the axios error for the status, with the answer's status,
body and headers, or a response when the caller's `validateStatus` accepts it) and SHALL NOT send the read as its own
GET. Any other non-2xx answer, and every read of a batch that fails, SHALL still go out as its own GET.

#### Scenario: a board list on a register that is not installed

- GIVEN a board whose lists include one on `decidiq/decision` and no decidiq register
- WHEN the board loads and its list reads go out in one `POST /apps/openregister/api/objects/reads`
- THEN the decidiq read's caller gets a 404 error with OpenRegister's problem body
- AND no `GET /apps/openregister/api/objects/decidiq/decision` request is sent

#### Scenario: a read the batch cannot answer

- GIVEN the batch answers a read 422 with `batchable: false`, or 401, 412, 429 or 5xx
- THEN that read is sent as its own GET, as before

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

### Requirement: The store's fetch list reads share the batch too

The library SHALL send the OpenRegister object list GETs it reads with
`fetch` (`useObjectStore`, `cnFetch`, through `trackedFetch`) by the same
rules as the axios client's: a plain list GET asked in the same task as
another goes out in the one `POST /api/objects/reads`, and its caller SHALL
receive a `Response` with the read's status, headers and body. A read whose
`init` carries anything but `method` and `headers`, or a header the batch
request does not send with the same value (an organisation, a translation
target, a bearer credential), SHALL go out as its own GET, unchanged. A
header the batch request sends itself with the same value (the user-language
`Accept-Language` that `registerTranslations()` also sets on the app's axios
client) SHALL NOT keep a read, axios or fetch, out of the batch.

#### Scenario: a facet read keeps its own request
- **WHEN** an index page reads its rows (`_limit=20`) and, apart, its facets (`_limit=1&_facets=extend`) in the same task
- **THEN** the facet read SHALL go out at once as its own GET and the rows read SHALL NOT wait for it in a batch
- @e2e exclude {request shape; covered by tests/utils/fetchOrBatch.spec.js}

#### Scenario: the client's user-language header
- **GIVEN** the app's axios client carries the user's `Accept-Language` by default
- **WHEN** two widgets ask list reads through it in the same task
- **THEN** one `POST /api/objects/reads` SHALL carry both reads
- @e2e exclude {request shape; covered by tests/utils/batchedObjectReads.spec.js}

#### Scenario: a dashboard's store-read widgets read their lists together
- **GIVEN** an OpenRegister that advertises `objectReadBatch`
- **WHEN** three object-table widgets read `GET objects/dossiq/case?_limit=3&_watching=true`, `...&_recent=true` and a filtered list through `useObjectStore` in the same task
- **THEN** one `POST /api/objects/reads` SHALL carry the three reads and each widget SHALL receive its rows
- @e2e exclude {request shape; covered by tests/utils/batchedObjectReads.spec.js}

#### Scenario: a read in an organisation
- **WHEN** a store read carries `X-OpenRegister-Organisation`
- **THEN** it SHALL go out as its own GET
- @e2e exclude {request shape; covered by tests/utils/batchedObjectReads.spec.js}

### Requirement: An identical GET in flight is asked once

The library SHALL send a plain GET it reads with `fetch` (through
`trackedFetch`: the store, `cnFetch`) that the batch does not answer only once
while an identical one is in flight: same URL, same headers (names compared
without case), and an `init` holding nothing but `method` and `headers`. Every
caller SHALL receive its own copy of the response, readable on its own. A
GET with a signal or any other fetch option, and every write, SHALL go out
unchanged. Once the GET settles, answered or failed, the next one SHALL be
sent again.

#### Scenario: the store and a visibility row read the case type in one wave
- **GIVEN** a dossiq case page whose store reads the case type while a widget visibility row reads the same URL
- **WHEN** both GETs are asked before the first answers
- **THEN** one request SHALL go out and both callers SHALL read its body
- @e2e exclude {request shape; covered by tests/utils/sharedGet.spec.js}

#### Scenario: a settled GET is asked again
- **WHEN** a GET has been answered or has failed and the same GET is asked
- **THEN** it SHALL go out as a new request
- @e2e exclude {request shape; covered by tests/utils/sharedGet.spec.js}
