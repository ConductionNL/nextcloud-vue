# Tasks: journey-payment-step

- [x] 1. `journeyModel.js`: `payment` in `JOURNEY_STEP_TYPES`; `journeyShapeErrors` refuses a payment step whose `subject` is not an earlier step's write, that has no `provider`, that carries `amount`/`currency`/`fee`/`price`, or whose `gate` is not `required`/`optional` (REQ-JPS-001).
- [x] 2. `src/utils/journeyPaymentRenderers.js`: `registerJourneyPaymentRenderer` and `journeyPaymentRenderer`, exported from the barrel (REQ-JPS-002).
- [x] 3. Run store `state.written` from `committed.objects`; `CnJourney` mounts the renderer only on a written subject, records `{ outcome, requestId }` under the step id, holds a `required` gate on `blocked`, lets `optional` continue (REQ-JPS-003, REQ-JPS-004).
- [x] 4. `docs/components/cn-journey.md` payment section; strings in `l10n/en.json` and `l10n/nl.json`.
- [x] 5. Jest `tests/components/CnJourneyPayment.spec.js`.
- [ ] 6. Live: shillinq registers its leges renderer and a portaliq journey with a `payment` step holds the applicant until the fee is authorized (shillinq `leges-at-intake` 2.2).
