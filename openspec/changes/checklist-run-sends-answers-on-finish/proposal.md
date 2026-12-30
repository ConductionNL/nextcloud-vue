# Proposal: checklist-run-sends-answers-on-finish

## Why

dossiq `inspection-checklists-onto-task` keeps an inspection run as one OpenRegister task, created and completed in one request (`POST /api/cases/{id}/checklist-results`, design D2 to D4). A run is never an open record the server holds while the inspector answers, so the checklist-run widget has nowhere to save an answer page by page: today it writes each page into a record (`answersPath`, `answers`) or through `saveAction`, one answer per call. The case page's inspection widget and the Field inspection page's middle frame (board DqInspection) still read the old run schema, `inspectionChecklistRun`, which blocks retiring the six legacy inspection schemas (that change's step 5).

## What changes

- `answersOnFinish: true`: the run holds every answer while it is open and writes nothing; Finish dispatches `finishAction` once with all answers. An `api-call` gets them in its payload under `answersField` (default `answers`), plus the picked record's id under `recordIdField` when set; any other action gets them as its last argument. Each answer is `{ questionId, value, note }`, with the place when `captureLocation` is on.
- The finish action's tokens read the page's own object (`@objectId`, `@object.<field>`), not the record the run picked (a template), because the run is about the page's record.
- A finish the server refuses keeps the run open with its answers and says so; the user can finish again.
- With `keepOffline`: the held answers are kept on the device per page object, so a reload finds them and two cases on the same template do not share answers; a finish without a connection is sent when it returns, and the device forgets the answers once the finish is taken.
- `record.filter` can name `@context.<name>.<path>`, a record the detail page reads beside its object (the case's type names its checklist template).
- Photos are not offered in this mode (as with `saveAction`): there is no record to attach them to until the run exists.

## Out of scope

- dossiq's manifest moving onto it (dossiq `inspection-checklists-onto-task` step 5).
- Photos for a run that is sent whole: a later change, when the finish endpoint takes uploads.
