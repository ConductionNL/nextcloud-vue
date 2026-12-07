# Delta: journey-runtime

## ADDED Requirements

### Requirement: The run store MUST speak OpenRegister's served journey-run API (REQ-JRS-001)

`createJourneyRunStore` SHALL call `/apps/openregister/api/journeys/{journeyId}/runs` (or the configured base): `POST answer` for a step that declares `writes[]`, `POST save` for any other step until the run has committed a write, and `GET resume?run=` to resume. Answers SHALL be sent keyed by field name and SHALL hold only the answers of the steps up to and including the step sent; a `payment` step's outcome SHALL NOT be sent.

#### Scenario: A writing step commits and its objects reach the run

- **GIVEN** a journey whose step `apply` declares a write `as: application`
- **WHEN** the filer completes `apply`
- **THEN** the store posts `{ step: 'apply', answers }` to `…/runs/answer`
- **AND** the committed object is in `state.written.application`

#### Scenario: Going back never sends a later step's answers

- **GIVEN** steps `who` and `kind` answered
- **WHEN** the filer changes `who`
- **THEN** the request carries only `who`'s fields

### Requirement: A part-way run MUST be resumable through its draft (REQ-JRS-002)

Before the first commit, the store SHALL save each completed step as the run's draft, keep the draft id as `runId`, keep a minted resume token and present it in `X-Journey-Run-Token`; `resume(runId)` SHALL restore the reached step and spread the answers back over the steps that ask for them.

#### Scenario: A second host resumes the run

- **GIVEN** a run saved after step `who`
- **WHEN** another store resumes it by id
- **THEN** it stands at `kind` with `who`'s answers
