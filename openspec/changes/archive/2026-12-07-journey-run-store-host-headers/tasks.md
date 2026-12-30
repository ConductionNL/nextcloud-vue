# Tasks: journey-run-store-host-headers

- [x] 1. `src/store/journeyRun.js`: `options.headers` (object or function) merged into every run request under the store's own headers and the run token; `CnJourney` and `CnJourneyDialog` pass a `runHeaders` prop to the store they create.
- [x] 2. Jest: `journeyRunStore.spec.js` (host headers on save and resume, read afresh per request, own `Content-Type` and run token win, a non-object ignored), `CnJourney.spec.js` and `CnJourneyDialog.spec.js` (`runHeaders` reaches the request). Red before (3 failures), green after.
- [x] 3. Docs: `docs/components/cn-journey.md`, `cn-journey-dialog.md`, `_generated/CnJourney.md`, `_generated/CnJourneyDialog.md`.
- [x] 4. Archived: the requirement added to `openspec/specs/journey-runtime/spec.md`.
