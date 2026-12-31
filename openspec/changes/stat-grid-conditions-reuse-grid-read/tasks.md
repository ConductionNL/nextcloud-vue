# Tasks

- [x] 1. Write the change (proposal, spec delta, tasks.md, plan.json with tracking_issue).
- [x] 2. A stat grid hands its own endpoint-source read to the cell conditions on the same url (`gridReads()` in `CnStatGridWidget.vue`). Scoped to the grid instead of widening the global condition-read cache, so no condition elsewhere serves an older answer.
- [x] 3. Tests in `tests/components/CnStatGridWidget.spec.js` for the shared read and for conditions it must not touch.
- [ ] 4. Measure learniq's Today page: one `today/counts` GET per load, after a learniq build on this library version.
