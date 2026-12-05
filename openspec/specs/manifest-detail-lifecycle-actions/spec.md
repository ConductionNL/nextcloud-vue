# manifest-detail-lifecycle-actions Specification

## Purpose
TBD - created by archiving change manifest-detail-lifecycle-actions. Update Purpose after archive.

## Requirements

### Requirement: REQ-MDLA-1 — CnDetailPage SHALL accept a `lifecycleActions` config

`CnDetailPage` SHALL expose an optional `lifecycleActions` prop (Object,
default `null`). When set AND the page has an `objectId` (or a loaded
object), the page SHALL render a `CnLifecycleActions` instance in its
header, forwarding the page's `objectId`, the loaded `object`, and the
config. When `lifecycleActions` is null/omitted the page SHALL NOT render
any transition affordance and SHALL behave exactly as before this change.

#### Scenario: omitting the config renders no transition buttons
- GIVEN a `CnDetailPage` mounted with `register`, `schema`, `objectId` and no `lifecycleActions`
- WHEN the page renders
- THEN no `CnLifecycleActions` instance is mounted

#### Scenario: declaring the config mounts CnLifecycleActions with the page object
- GIVEN a `CnDetailPage` with `objectId='o1'`, a loaded object `{ status: 'open' }`, and `lifecycleActions={ field: 'status' }`
- WHEN the page renders
- THEN a `CnLifecycleActions` instance is mounted
- AND it receives `objectId='o1'`, the loaded object, and the config `{ field: 'status' }`

### Requirement: REQ-MDLA-2 — CnLifecycleActions SHALL derive allowed transitions from OpenRegister

`CnLifecycleActions` SHALL, when the config is `{ field: '<name>' }` (no
explicit `transitions`), GET
`/apps/openregister/api/objects/{id}/available-actions` and render one
button per returned action, using the action's `description` as the label
when present and a title-cased action name otherwise.

#### Scenario: server-derived buttons
- GIVEN `CnLifecycleActions` with `objectId='shift-1'` and config `{ field: 'status' }`
- AND `/available-actions` returns `{ actions: [{ action: 'close', to: 'closed' }, { action: 'void', to: 'voided', description: 'Void shift' }] }`
- WHEN the component mounts
- THEN it requests `/apps/openregister/api/objects/shift-1/available-actions`
- AND renders two buttons labelled `Close` and `Void shift`

#### Scenario: no allowed actions renders nothing
- GIVEN `/available-actions` returns `{ actions: [] }`
- WHEN the component mounts
- THEN no transition buttons (and no wrapper) are rendered

### Requirement: REQ-MDLA-3 — an explicit `transitions` array SHALL be filtered by current state

`CnLifecycleActions` SHALL, when the config carries an explicit
`transitions: [{ from, to, action, label, confirm?, variant? }]` array,
render only the transitions whose `from` includes the object's current
lifecycle value (a missing `from` means "any state") and SHALL NOT call
`/available-actions`.

#### Scenario: config-declared transitions filtered by status
- GIVEN an object `{ status: 'open' }` and config with transitions `[{ from: 'open', to: 'closed', action: 'close', label: 'Close shift' }, { from: 'closed', to: 'archived', action: 'archive' }]`
- WHEN the component renders
- THEN only the `close` button (labelled `Close shift`) is rendered
- AND no request to `/available-actions` is made

### Requirement: REQ-MDLA-4 — clicking a transition SHALL POST it and reload the object

Clicking a transition button SHALL POST `{ action }` to
`/apps/openregister/api/objects/{id}/transition`, emit `transitioned`
`{ action, to, object }` and `reload` on success, and (in server-derived
mode) re-fetch the available actions. The hosting `CnDetailPage` SHALL
re-fetch the object on `reload` so the new state renders.

#### Scenario: applying a transition
- GIVEN a rendered `close` button on `CnLifecycleActions` for `objectId='shift-1'`
- WHEN the button is clicked AND `/transition` resolves with the updated object
- THEN a POST is sent to `/apps/openregister/api/objects/shift-1/transition` with body `{ action: 'close' }`
- AND `transitioned` is emitted with `{ action: 'close', to: 'closed', object }`
- AND `reload` is emitted

#### Scenario: detail page re-fetches on reload
- GIVEN a `CnDetailPage` in schema-driven mode hosting `CnLifecycleActions`
- WHEN the child emits `reload`
- THEN the page calls `objectStore.fetchObject(type, objectId)` again

### Requirement: REQ-MDLA-5 — a rejected transition SHALL surface the server message

`CnLifecycleActions` SHALL, when `/transition` returns a 403/422 with
`{ error: '<reason>' }`, display `<reason>` inline and SHALL NOT emit
`reload`.

#### Scenario: rejected transition shows the reason
- GIVEN a `close` button and `/transition` rejecting with status 422 and `{ error: 'Cannot close: open balance.' }`
- WHEN the button is clicked
- THEN the inline error reads `Cannot close: open balance.`
- AND `reload` is NOT emitted

### Requirement: A reference input is picked, never typed

`CnTransitionInputDialog` SHALL render an input whose schema property
resolves to an object reference (`$ref`) with `CnResourceSelect` over the
referenced schema, and SHALL send the picked object's uuid as the input's
value. An input entry MAY carry `picker` with `filter` (field values the
candidates must match), `excludeSelf` (drop the record the transition runs
on) and `labelField`. `CnResourceSelect` SHALL accept `filter` (default
`{}`) and `exclude` (default `[]`) props to support this.

#### Scenario: Merging a duplicate learner

- **GIVEN** a LearnerProfile detail page with a manifest transition `merge` whose input is `{field: "mergedInto", required: true, picker: {filter: {lifecycle: "active"}, excludeSelf: true}}` and `mergedInto` declared `format: uuid`, `$ref: LearnerProfile`
- **WHEN** the user chooses Merge into another account
- **THEN** the dialog SHALL render a record picker over learner profiles, not a text field
- **AND** its list request SHALL carry `lifecycle=active` and the current profile SHALL NOT be offered
- **AND** confirming SHALL send `data: {mergedInto: "<picked uuid>"}`

#### Scenario: Nothing picked, nothing sent

- **GIVEN** the same required input
- **WHEN** no record is picked
- **THEN** the confirm button SHALL be disabled

#### Scenario: A plain text input is unchanged

- **GIVEN** an input whose property is a string without `$ref`
- **WHEN** the dialog opens
- **THEN** it SHALL render a text field as today

@e2e include On a detail page with a merge transition, open the dialog; assert a record picker without the current record; pick one; confirm; assert the transition request carries the picked uuid.

### Requirement: An object input can be filled one field at a time

An input whose schema property is `type: object` SHALL render its
sub-properties as fields. An input entry MAY carry `fields`, a list of
sub-property names; then only those SHALL render. On confirm the dialog
SHALL send the input as one object: the record's current value of that
property (or `{}`) with the typed sub-values merged over it. The dialog
SHALL NOT send dotted keys.

#### Scenario: Recording the municipality's answer

- **GIVEN** an attendance flag in state `reported` whose `municipalityFeedback` is `{receivedAt: null, recordedBy: null}`, and the hint `inputs: {recordMunicipalityFeedback: [{field: "municipalityFeedback", fields: ["masRoute", "note"]}]}`
- **WHEN** the user chooses Record the municipality's answer
- **THEN** the dialog SHALL show MAS route and Note only
- **AND** confirming with "Route B" and "Called on Monday" SHALL send `data: {municipalityFeedback: {receivedAt: null, recordedBy: null, masRoute: "Route B", note: "Called on Monday"}}`

#### Scenario: Without a fields list every sub-property shows

- **GIVEN** an object input without `fields`
- **WHEN** the dialog opens
- **THEN** every sub-property of the object SHALL render

### Requirement: Input hints apply to server-declared transitions

`CnDetailPage` SHALL accept `config.lifecycleActions.inputs`, a map of
action name to a list of `{field, picker?, fields?}`, and SHALL merge each
entry onto the server-declared input with the same `field` before the dialog
opens. A hint whose `field` the server does not declare SHALL be ignored with
one console warning and SHALL NOT add an input. The v2 manifest schema SHALL
accept the key.

#### Scenario: A hint for an undeclared field

- **GIVEN** a hint for field `extra` on an action whose server inputs are `[{field: "municipalityFeedback"}]`
- **WHEN** the dialog opens
- **THEN** only the municipalityFeedback input SHALL render and one warning naming `extra` SHALL be logged

### Requirement: REQ-MDLA-6 A transition confirms, reports and offers undo

`CnLifecycleActions` SHALL open a confirm dialog before a transition with
`variant: danger`, a transition into a final state, or a transition with
`confirm: true`; `confirm: false` SHALL skip it. After a successful POST it
SHALL show a success toast naming the object and the new state. When the
transition graph declares a reverse transition from the new state to the old
one, the toast SHALL carry an Undo that posts it within 10 s. `feedback:
false` on the `lifecycleActions` config SHALL suppress the toast only.

#### Scenario: Close asks first

- **GIVEN** a transition "Close" into a final state
- **WHEN** the user clicks it
- **THEN** a confirm dialog opens and Cancel sends no request

#### Scenario: Pick up reports and undoes

- **GIVEN** a transition "Pick up" from open to assigned, and a declared reverse "Release" from assigned to open
- **WHEN** the POST succeeds
- **THEN** a toast reads "Moved {title} to Assigned" with Undo, and Undo posts "Release"

#### Scenario: No reverse edge, no Undo

- **GIVEN** a transition whose target state declares no transition back
- **WHEN** the POST succeeds
- **THEN** the toast renders without an Undo button

@e2e include On a detail page with lifecycle actions, click a final-state transition; assert the confirm; cancel; assert no request; click a transition with a reverse edge; assert the Undo and the reverse POST.
