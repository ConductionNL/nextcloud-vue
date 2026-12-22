# object-list-reads Delta

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [batched-read-refusal-is-the-answer](../../)

## ADDED Requirements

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
