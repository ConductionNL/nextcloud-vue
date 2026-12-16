# CnJourney

The one in-page renderer for an OpenRegister `journey`. It composes `CnFormPage` for each form step and adds the progress indicator (`CnProcessSteps`), branching, a review step, submit and resume. `CnJourneyDialog` renders the same journey in a modal. Both load on demand, so a page that shows no journey does not download them.

## Usage

```vue
<CnJourney :journey="journey" :run-id="$route.query.run" @run-started="keepRun" @submitted="done" />
```

A journey is `{ id, title, steps[], successMessage? }`:

- A step is `{ id, title, type }`. `type` is `form` (with `form: { fields, steps? }`, rendered by `CnFormPage` with the config unchanged), `review` or `payment` (below).
- A step with its own `steps[]` is a group, one level deep. A third level is reported as an error and not rendered. `navigable: false` makes the group a heading only.
- A step or sub-step may have a `condition` (a `visibleWhen` condition over the answers so far). When it is false the step is not shown or reachable and the rest are renumbered.
- A step may have `branch: [{ when, goto }]`. The first rule that holds decides the next step; a rule that cannot be evaluated is false, the default step is used and the failure is recorded on the run.
- Conditions and branch rules are evaluated by the shared `visibleWhen` evaluator (local, endpoint and source modes) and nothing else.

Answers are saved to the run as each step completes through the run store (`createJourneyRunStore`), so a run resumes at the recorded step with its answers, in a page or a dialog. The store speaks OpenRegister's journey-run API: a step that declares `writes[]` is answered (`POST …/runs/answer`, its writes commit all or none); until the first commit any other step is saved as the run's draft (`POST …/runs/save`, an anonymous run keeps its resume token in `state.token`); `resume` reads `GET …/runs/resume`. A host that proxies the run API for filers who are not Nextcloud users passes its `endpoint` and its credential in `runHeaders` (or `createJourneyRunStore({ headers })`); OpenRegister's own route needs neither. Answers go out keyed by field name, only those in scope at the step. A run resumes while it is a draft; once a step has committed, OpenRegister has no draft left to resume. A host provides mount, chrome and theme only; it does not add step types, field types, validation rules or branch operators (`npm run check:journey-vocabulary`).

On the review step a list answer (an array of objects) shows through `CnJourneyReviewList`. When a later write repeats over it (`forEach`, `targetBy`, `targets`) each item shows what it will be filed as, and Submit stays disabled, with the reason, while an item cannot be filed. Change returns to the step with the values kept and focus on that item.

## Payment steps

A `payment` step (ADR-085 Decision 8) takes a fee inside the journey: `{ id, title, type: 'payment', provider, subject, gate? }`.

- `provider` is the app id that owns the money (`shillinq` for leges). That app registers the step's renderer once, with `registerJourneyPaymentRenderer('shillinq', Component)`; a host registers nothing and adds no step kind. Renderers are kept on the page global, so a provider can register from its every-page script and reach a journey another app's bundle mounts. Such a renderer cannot be a component of its own Vue copy: it registers a `{ mount(el, props), unmount(el) }` pair instead, which the step hosts in an element of its own (as a `renderMode: 'mount'` leaf) with `props` = `{ step, subject, runId, previous, onOutcome }`, and reports with `onOutcome({ outcome, requestId })`.
- `subject` names the object the fee is raised on: the `as` of a write (`writes[]`) of an earlier step (a write without `as` is `write<index>`). A payment step before that write, without a `provider`, with an `amount`, `currency`, `fee` or `price` of its own, or with an unknown `gate` is a shape error and the journey is not rendered.
- `gate` is `required` (default) or `optional`. The renderer reports `outcome` with `{ outcome, requestId? }`: `noFee`, `complete` or `unpriced` move the run on; `blocked` (a required fee not authorized yet) holds it on the step with "This step is complete once the payment is authorized." until the renderer reports again. An `optional` step moves on whatever the outcome, and offers "Continue without paying now".

The renderer receives `step`, `subject` (`{ as, id, register?, schema?, reference? }`, from what the run API answered when the earlier step committed: `committed.objects`), `runId` and `previous` (the `{ outcome, requestId }` this run recorded for the step, so a resumed run reuses its request and never raises a second one). Until the subject is written nothing is mounted, so nothing is charged against answers that are not a record yet. The step's record is saved to the run under its id and is not shown on the review.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `journey` | Object | `{ steps: [] }` | The journey to render. |
| `runId` | String | `''` | A recorded run to resume. Empty: a run starts on the first completed step. |
| `store` | Object | `null` | A run store shared with another host (the dialog does this). Empty: one is created. |
| `endpoint` | String | `''` | Run API base of this journey for the created store. Empty: OpenRegister's `/apps/openregister/api/journeys/{id}/runs`. |
| `runHeaders` | Object \| Function | `null` | Headers every run request of the created store carries, or a function answering them per request. A host whose filers are not Nextcloud users (a portal resident) sends its own session credential to its own `endpoint` this way; read per request, so a rotated credential is used. The store's own headers and the run token win over these. |
| `submitLabel` | String | `''` | Label of the final Submit button. Empty: "Submit". |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `run-started` | run id | The first step was saved and the run exists. Keep the id to resume elsewhere. |
| `step` | `{ from, to }` | The journey moved to another step. |
| `submitted` | object | The run was submitted; the server's result. |

## Slots

None.
