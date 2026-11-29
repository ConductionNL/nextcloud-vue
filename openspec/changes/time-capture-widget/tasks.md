# Tasks: time-capture-widget

- [x] 1. `src/components/CnTimeCapture/CnTimeCapture.vue`: Start, Pause, Resume and Stop run one timer; buttons at least 48 x 48 px (REQ-TCW-001).
- [x] 2. Stop enqueues one capture `{start, durationMinutes, note?, project?}` on `{apiBase}/objects/{register}/{schema}/{objectId}/time-tracker/time` through `useOfflineQueue`, and says how many wait (REQ-TCW-002).
- [x] 3. A running or paused timer survives a reload through localStorage, and runs on without it (REQ-TCW-003).
- [x] 4. Exported from the barrel, `docs/components/cn-time-capture.md`, strings in `l10n/en.json` and `l10n/nl.json`.
- [x] 5. Jest `tests/components/CnTimeCapture.spec.js`.
- [ ] 6. Live: pipelinq's mobile timer page books an entry offline and once online on a TimeManager instance (pipelinq `time-entry-mobile-offline` 3.1; needs openregister#11454 on the instance).
