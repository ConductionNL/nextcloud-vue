# Tasks: checklist-run-sends-answers-on-finish

- [x] 1. `CnChecklistRunWidget`: `answersOnFinish` holds the answers (no object API write, no `saveAction`, no photos) and sends them all with `finishAction`; `answersField`, `recordIdField`; the finish's tokens read the page's object (REQ-CRS-AOF-001).
- [x] 2. A refused finish keeps the run open with its answers and an error line; a finish that succeeds emits `finished` once (REQ-CRS-AOF-002).
- [x] 3. With `keepOffline`: held answers on the device per page object, restored after a reload; an offline finish is sent when the connection returns, then the device forgets them (REQ-CRS-AOF-003).
- [x] 3b. `record.filter` resolves `@context.<name>.<path>` from the detail page's object context (REQ-CRS-AOF-001).
- [x] 4. Jest `tests/components/CnChecklistRunWidgetAnswersOnFinish.spec.js`; the other checklist-run suites unchanged.
- [ ] 5. Live: dossiq's case page inspection widget submits a run as one task (dossiq `inspection-checklists-onto-task` step 5).
