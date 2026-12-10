# Tasks: journey-run-store-openregister-api

- [x] 1. `src/store/journeyRun.js` speaks OpenRegister's served journey-run API (`/api/journeys/{journeyId}/runs/answer|save|resume`): writing steps answered, other steps saved as the draft until the first commit, flat in-scope answers, resume token kept and presented, `submit` answers the reached writing step, failures kept on the store (REQ-JRS-001, REQ-JRS-002). `CnJourney`/`CnJourneyDialog` pass the journey to the store.
- [x] 2. Jest: `tests/components/journeyRunStore.spec.js`, the OR-shaped `fakeRunApi` in `tests/support/journeyHarness.js`, `CnJourney.spec.js` and `CnJourneyPayment.spec.js` updated.
- [x] 3. `docs/components/cn-journey.md`: the endpoint and what a run persists.
- [ ] 4. Live: a portaliq journey on a Nextcloud with OpenRegister main answers, saves and resumes through this store (portaliq#617; shillinq `leges-at-intake` 2.2).
