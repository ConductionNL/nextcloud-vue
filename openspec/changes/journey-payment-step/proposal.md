# Proposal: journey-payment-step

## Why

ADR-085 Decision 8 (hydra#823, accepted by Ruben on 7 Dec 2026) adds a fourth journey step kind, `payment`, so an intake can take a fee inside the journey. shillinq `leges-at-intake` 2.2 needs it: its `LegesIntakeStepService` already decides the step (outcomes `noFee`, `complete`, `blocked`, `unpriced`) but `CnJourney` renders only `form` and `review` steps, so there is nothing to register shillinq's renderer on.

## What changes

- `payment` joins the closed set of step types. A payment step declares `provider`, `subject` (an earlier step's write, by its `as`) and `gate` (`required` or `optional`). A payment step without an earlier-written subject, without a provider, with an amount of its own or with an unknown gate is a shape error.
- `registerJourneyPaymentRenderer(provider, component)` / `journeyPaymentRenderer(provider)`: one renderer per provider app id.
- The run store keeps the objects the run API reports a step committed (`committed.objects`), by write name, in `state.written`.
- `CnJourney` mounts the provider's renderer on the written subject with what the run recorded for the step, saves the reported `{ outcome, requestId }` under the step's id, and applies the gate.

## Out of scope

- shillinq's renderer and portaliq mounting `CnJourney` (shillinq `leges-at-intake` 2.2, portaliq#617).
- The fee, the request and the checkout: those are the provider's.
