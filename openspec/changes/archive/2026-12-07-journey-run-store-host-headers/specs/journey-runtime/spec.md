# journey-runtime (delta)

## ADDED Requirements

### Requirement: A host MAY send its own credential with every run request (REQ-JRS-003)

A host whose filers are not Nextcloud users SHALL be able to give the run store, or `CnJourney` / `CnJourneyDialog` through `runHeaders`, headers that every run request (`answer`, `save`, `resume`) carries, as an object or as a function read at each request. The store's own `Content-Type` and the run's `X-Journey-Run-Token` SHALL win over a host header of the same name.

#### Scenario: A portal host's bearer reaches its run endpoint

- **GIVEN** `CnJourney` mounted with `endpoint: "/apps/portaliq/portal/api/journeys/permit/runs"` and `runHeaders: () => ({ Authorization: "Bearer <session>" })`
- **WHEN** the filer completes the first step
- **THEN** the save request goes to that endpoint carrying `Authorization: Bearer <session>`

#### Scenario: A rotated credential is used on the next request

- **GIVEN** a store whose `headers` function answers the current bearer
- **WHEN** the bearer changes between two saves
- **THEN** the second save carries the new bearer

#### Scenario: A host header cannot replace the run token

- **GIVEN** a host header `X-Journey-Run-Token: forged` and a run whose save minted token `tok-1`
- **WHEN** the next step is saved
- **THEN** the request carries `X-Journey-Run-Token: tok-1`
