# Proposal: journey-run-store-openregister-api

## Why

The journey run store (`createJourneyRunStore`, change journey-runtime) was written against a run API that OpenRegister never served: `POST/PUT /apps/openregister/api/journey-runs[/{id}]`, `…/submit` and `…/failures`. OpenRegister main serves the journey-run API of its change or-form-and-journey-registry instead: `POST /api/journeys/{journeyId}/runs/answer` (commit a step's writes, all or none), `POST …/runs/save` (a part-way run as the draft of the journey's first destination; an anonymous run gets a resume token once), `GET …/runs/resume?run=` (flat answers and the reached step), with answers keyed by field name and refused when a later step asks for them. So every `CnJourney` outside the Jest harness fails on its first step, and no host (portaliq#617, shillinq `leges-at-intake` 2.2) can mount a journey. helper-portaliq-1 named this gap on 7 Dec 2026 as what keeps the portaliq half of the payment step from starting.

## What changes

- The run store speaks the served API. A step that declares `writes[]` is answered (writes commit; `committed.objects` lands in `state.written`, as the payment step needs). Before the first commit, any other step is saved as the run's draft (`runId` is the draft's id; a later answer passes it as `_draft` so the draft is the object it becomes). A minted resume token is kept in `state.token` and presented in `X-Journey-Run-Token`.
- Answers go out flat and in scope: only the steps up to the one answered, never a payment outcome.
- `resume` reads `GET …/runs/resume` and spreads the flat answers back over the steps that ask for them; it asks only with a run id or a token.
- `submit` answers the step the run stands at when that step writes; earlier steps committed when answered.
- `report` keeps a failed branch rule on the store only (no route for it).
- `CnJourney` and `CnJourneyDialog` hand the journey to the store; `run-started` is emitted only once a run id exists.

## Out of scope

- OpenRegister changes: the store follows what main serves.
- portaliq mounting `CnJourney` (portaliq#617).
- Resuming a run after its first commit: OpenRegister resumes drafts only.
