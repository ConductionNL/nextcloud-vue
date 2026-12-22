# cn-workspace-context-widgets Specification

## Purpose
TBD - created by archiving change cn-workspace-context-widgets. Update Purpose after archive.

## Requirements

### Requirement: Page-level workspace context

`CnDashboardPage` SHALL provide a reactive `cnWorkspaceContext` bag (a `ref({})`) to its widget
descendants so widgets on the same page can share state — one widget writes a key, sibling
widgets read it. The bag SHALL be provided unconditionally and start empty, so dashboards that
do not use it are unaffected.

#### Scenario: A widget writes and a sibling reads

- GIVEN a dashboard page with two widgets that both inject `cnWorkspaceContext`
- WHEN one widget writes a key into the bag (replacing the bag object)
- THEN the other widget's computed reads of that key MUST update reactively

#### Scenario: Inert when unused

- GIVEN a dashboard page whose widgets never read or write the workspace context
- WHEN the page renders
- THEN behaviour MUST be identical to a page without the context (no errors, no extra fetches)

### Requirement: `@workspace.*` filter tokens

`resolveFilterTokens` SHALL resolve a `@workspace.<key>` filter value against `ctx.workspace`.
A trailing `?` (`@workspace.<key>?`) SHALL mark the token OPTIONAL: when the key is unset the
token is left unresolved and callers drop the filter key (show all) via `dropOptionalUnresolved`.
A required (`?`-less) token left unresolved SHALL be reportable via `hasUnresolvedTokens` so a
bound widget can detect "the page state I depend on isn't set yet". Without `ctx.workspace`,
the tokens SHALL pass through unchanged.

#### Scenario: Required token resolves from workspace state

- GIVEN a filter `{ client: "@workspace.selectedClient" }` and `ctx.workspace.selectedClient = "42"`
- WHEN the filter is resolved
- THEN the resolved filter MUST be `{ client: "42" }`

#### Scenario: Optional token dropped when unset

- GIVEN a filter `{ queue: "@workspace.selectedQueue?" }` and no `selectedQueue` in the workspace
- WHEN the filter is resolved and `dropOptionalUnresolved` is applied
- THEN the `queue` key MUST be removed (the list shows all rows)

#### Scenario: Required token unresolved is detectable

- GIVEN a filter `{ client: "@workspace.selectedClient" }` and no `selectedClient` set
- WHEN the filter is resolved
- THEN `hasUnresolvedTokens` MUST return true (and `isOptionalUnresolved` MUST be false for the value)

### Requirement: CnObjectListWidget reacts to workspace context

`CnObjectListWidget` SHALL inject `cnWorkspaceContext` and resolve `@workspace.*` tokens in its
filter. When a REQUIRED token is still unresolved, the widget SHALL render a configurable
`content.prompt` and SHALL NOT fetch the register. When an OPTIONAL token is unset, the widget
SHALL drop that filter key and list normally. The widget SHALL refetch when the resolved filter
changes (i.e. when the workspace state a token reads changes).

#### Scenario: Prompt instead of fetching when a required token is unresolved

- GIVEN a widget with filter `{ client: "@workspace.selectedClient" }` and no client selected
- WHEN the widget renders
- THEN it MUST display `content.prompt` and MUST NOT issue a register fetch

#### Scenario: List reveals when the required token resolves

- GIVEN the prompt is showing
- WHEN `selectedClient` is written into the workspace context
- THEN the widget MUST fetch and display the rows filtered to that client

#### Scenario: Optional token unset lists everything

- GIVEN a widget with filter `{ queue: "@workspace.selectedQueue?" }` and no queue selected
- WHEN the widget renders
- THEN it MUST fetch the list with the `queue` key dropped (all rows), not a prompt

### Requirement: CnResourceSelect creates from the search term

`CnResourceSelect` SHALL search an OpenRegister `register`+`schema` for objects matching the
typed term and render them as options. When `allowCreate` is set (default) and the term is at
least `minChars` and matches no existing option label exactly, the component SHALL offer a
synthetic "Create '<term>'" option that, when chosen, persists a new object (writing the term
to `labelField`, merging `createDefaults`) and selects it. It SHALL emit `update:modelValue`
with the selected/created object id and `create` with the created object. A pre-set
`modelValue` SHALL be label-resolved.

#### Scenario: Create a new object from the typed term

- GIVEN the agent types a name that matches no existing object
- WHEN the agent picks the "Create '<name>'" option
- THEN the component MUST save a new object with that name and emit `update:modelValue` with its id and `create` with the object

#### Scenario: Select an existing object

- GIVEN the search returns matching objects
- WHEN the agent picks one
- THEN the component MUST emit `update:modelValue` with that object's id (and MUST NOT create)

### Requirement: interaction-form dashboard widget

The library SHALL register an `interaction-form` dashboard widget kind (`CnInteractionFormWidget`)
that persists a contactmoment to OpenRegister via `useObjectStore` and, as a workspace widget,
writes `selectedClient` (the chosen/created client id) and `activeSummary` (the live summary
text) into the page workspace context. Its client picker SHALL be `CnResourceSelect`. All
schema/field/enum choices SHALL come from `content` so the widget carries no app-specific
vocabulary.

#### Scenario: Registering a contactmoment writes the client to the workspace

- GIVEN the agent selects (or creates) a client in the interaction widget
- WHEN the selection is made
- THEN the widget MUST write `selectedClient` into the workspace context
- AND clicking Register MUST persist a contactmoment with the configured fields

#### Scenario: Typing the summary streams it to the workspace

- GIVEN the agent types in the summary field
- WHEN the value changes
- THEN the widget MUST write the text into the workspace context's `activeSummary`

### Requirement: kb-search dashboard widget

The library SHALL register a `kb-search` dashboard widget kind (`CnKbSearchWidget`) that
searches a configurable HTTP endpoint and renders the returned articles. The query SHALL be
driven both by manual typing (debounced) and by a workspace key (`content.bindTo`, default
`activeSummary`) another widget writes; manual input SHALL override the bound text until
cleared. The widget SHALL degrade gracefully: an empty body, a 503, or a network error SHALL
render an empty/unavailable state and SHALL NOT throw.

#### Scenario: The bound summary drives the search

- GIVEN the workspace `activeSummary` changes to a long-enough string and the agent has not typed manually
- WHEN the change propagates
- THEN the widget MUST query the configured endpoint with that text (debounced) and render the results

#### Scenario: Unavailable backend degrades gracefully

- GIVEN the endpoint returns a 503 or a network error
- WHEN a search runs
- THEN the widget MUST render the unavailable state and MUST NOT throw or log an error that breaks the page

### Requirement: CnObjectListWidget opens its create form in context

`openCreate` SHALL mount `CnFormDialog` with the widget's `register` and with
`initialData` derived from the resolved filter: each filter key that is a
property of the schema, with `@objectId`, `@me` and `@workspace.*` resolved.
Operator keys and keys absent from the schema SHALL be dropped. A `$ref`
property SHALL render as a picker.

#### Scenario: Task created on the case

- **GIVEN** an object-list over `caseTask` with `filter: { case: "@objectId" }` on case `c1`, where `case` is required
- **WHEN** the user clicks "+ Add"
- **THEN** the form opens with `case` set to `c1`, the Create button is enabled once `title` is filled, and the saved task carries `case: c1`

#### Scenario: Operator keys are not initial data

- **GIVEN** `filter: { case: "@objectId", "deadline[lt]": "@today" }`
- **WHEN** the form opens
- **THEN** `initialData` is `{ case: "c1" }`

#### Scenario: Reference renders as a picker

- **GIVEN** a schema whose `case` is `$ref` to `case` and a widget declaring `register`
- **WHEN** the form opens
- **THEN** the `case` field is a reference picker showing the case title, not a text box

@e2e include On a case detail, click "+ Add" on the tasks object-list; assert the case field is prefilled and read as a label; fill a title; save; assert the new row lists under the case.

### Requirement: A prefilled parent stays put

With `content.lockFilterFields` (default `true`), a reference field prefilled
from the filter SHALL render read-only with its resolved label.
`content.createDefaults` SHALL merge over the filter-derived initial data.

#### Scenario: Locked parent

- **GIVEN** the default `lockFilterFields`
- **WHEN** the form opens from a case-scoped list
- **THEN** the `case` field is read-only and shows the case title

#### Scenario: Defaults merge

- **GIVEN** `createDefaults: { direction: "outbound" }` on a contact moment list
- **WHEN** the form opens
- **THEN** `direction` is preselected as outbound and `case` is still prefilled

@e2e include Open the create form from a scoped list with `createDefaults`; assert the locked parent and the default value.

### Requirement: CnObjectListWidget groups rows by a field

Given `content.groupBy` naming a row field path, `CnObjectListWidget` SHALL
bucket the fetched (and facet-narrowed) rows into one heading and table per
distinct value at that path, in first-seen order. `content.groupLabel`
SHALL name the field path used for the heading text, defaulting to the raw
`groupBy` value when absent. A `groupBy` value that resolves to an object
(an `extend`-inlined reference) SHALL group by that object's `id`.

#### Scenario: Rows bucket by type

- **GIVEN** an object-list with `groupBy: "informatieobjecttype"` over rows `[{id:1,informatieobjecttype:"besluit"},{id:2,informatieobjecttype:"aanvraag"},{id:3,informatieobjecttype:"besluit"}]`
- **WHEN** the widget renders
- **THEN** two groups render, "besluit" holding rows 1 and 3 and "aanvraag" holding row 2, in that first-seen order

#### Scenario: An extend-inlined reference groups by id, not by its stringified form

- **GIVEN** `groupBy: "informatieobjecttype"`, `groupLabel: "informatieobjecttype.description"`, `extend: ["informatieobjecttype"]`, and two rows both carrying `informatieobjecttype: {id: "t1", description: "Besluit"}`
- **WHEN** the widget renders
- **THEN** exactly one group renders, keyed `t1` and labelled "Besluit", holding both rows

#### Scenario: No groupBy renders the ungrouped path

- **GIVEN** `content.groupBy` is absent
- **WHEN** the widget renders
- **THEN** rows render in a single table, unchanged from before this change

@e2e include On a case with documents of two informatieobjecttype values, open the Documents tab; assert two group headings render with the right documents under each.

### Requirement: CnObjectListWidget supports multi-select and bulk actions

Given `content.selectable: true`, `CnObjectListWidget` SHALL render
CnDataTable's checkbox column and track the selection. Given
`content.bulkActions` (the same action shape as `rowActions`), a bar
listing those actions SHALL render once at least one row is selected. A
`handler` bulk action SHALL receive the array of selected row objects
appended to its `args`; an `open-modal` bulk action SHALL receive the
selected ids as `props.selectedIds`. Dispatching a bulk action SHALL clear
the selection.

#### Scenario: Bulk bar appears only once something is selected

- **GIVEN** `selectable: true` and a `bulkActions` entry "Mark final"
- **WHEN** no row is selected
- **THEN** no bulk bar renders
- **WHEN** one row is selected
- **THEN** the bulk bar renders showing "1 selected" and a "Mark final" button

#### Scenario: A handler bulk action receives the selected rows, not just ids

- **GIVEN** two rows selected, `bulkActions: [{label: "Mark final", type: "handler", handler: "markFinal"}]`
- **WHEN** "Mark final" is clicked
- **THEN** the dispatched action's `args` carries the array of the two selected ROW OBJECTS
- **AND** the selection is cleared afterward

#### Scenario: An open-modal bulk action receives selectedIds as props

- **GIVEN** one row selected, `bulkActions: [{label: "Change confidentiality", type: "open-modal", target: "ConfidentialityDialog"}]`
- **WHEN** the action is clicked
- **THEN** the dispatched action's `props.selectedIds` carries the selected id(s)

@e2e include On the Documents tab, select two documents, click "Mark final" in the bulk bar; assert both documents transition and the selection clears.

### Requirement: CnObjectListWidget supports interactive column sort

Given `content.sortable` (`true` for every column, or an array of column
keys), the matching `CnDataTable` column headers SHALL become clickable to
sort, without overriding a column's own explicit `sortable: false`. A sort
click SHALL re-fetch with the new field's `_order`; a cleared sort (no
active key) SHALL re-fetch with no `_order` param.

#### Scenario: A header click changes the fetch order

- **GIVEN** `sortable: true`, `sort: {field: "creatiedatum", dir: "desc"}`, and a "Title" column
- **WHEN** the "Title" header is clicked (ascending)
- **THEN** the next fetch sends `_order[title]=asc` and no `_order[creatiedatum]`

#### Scenario: A cleared sort goes unordered

- **GIVEN** the "Title" column is actively sorted ascending
- **WHEN** the header is clicked again to clear it
- **THEN** the next fetch carries no `_order[title]` param

@e2e include On the Documents tab, click the Title column header; assert the row order changes and the request carries the new order.

### Requirement: CnObjectListWidget supports a facet filter

Given `content.facet: { field, label? }`, `CnObjectListWidget` SHALL render
one filter chip per distinct value of that field across the currently
loaded rows (flattening an array-valued field), and SHALL narrow the
rendered rows to those whose value at that field intersects the selected
chips (a row matches on ANY selected value, not all of them). A selection
matching zero rows SHALL render a distinct "no items match this filter"
state from the "no rows at all" empty state.

#### Scenario: Chips list the distinct values in use

- **GIVEN** `facet: {field: "keywords"}` over rows carrying `keywords: ["bezwaar","spoed"]`, `["bezwaar"]`, and `[]`
- **WHEN** the widget renders
- **THEN** two chips render: "bezwaar" and "spoed"

#### Scenario: A row matches on any selected keyword, not all of them

- **GIVEN** row A carries `keywords: ["bezwaar","spoed"]` and row B carries `keywords: ["spoed"]`, and "bezwaar" is selected
- **WHEN** the filter applies
- **THEN** row A is shown (it carries "bezwaar", even though it also carries "spoed") and row B is hidden

#### Scenario: No match shows the clear-filter state, not the no-rows state

- **GIVEN** rows are loaded and a facet value is selected that matches none of them
- **WHEN** the widget renders
- **THEN** a "No items match this filter" state with a "Clear filter" action renders, distinct from the empty-register state

@e2e include On the Documents tab, select a keyword chip that narrows to one document, then clear it; assert the full dossier returns.

### Requirement: A click-to-upload button rides the declared dropZone action

Given `content.dropZone`, `CnObjectListWidget` SHALL render a click-to-pick
upload button dispatching the SAME declared action a file drop would,
unless `content.upload` is `false`. No `dropZone` SHALL render no upload
button.

#### Scenario: The button dispatches the same action as a drop

- **GIVEN** `dropZone: {type: "handler", handler: "upload"}`
- **WHEN** the upload button's file picker returns files
- **THEN** the dispatched action carries those files, identically to a drop

#### Scenario: content.upload: false suppresses the button

- **GIVEN** `dropZone` is declared and `upload: false`
- **WHEN** the widget renders
- **THEN** no upload button renders (drag-and-drop still works)

@e2e include On the Documents tab, click Upload and pick a file; assert it uploads identically to a drag-and-drop.

### Requirement: CnObjectListWidget reports its writes

After its create dialog saves, `CnObjectListWidget` SHALL rely on the dialog's
toast and SHALL NOT show a second one. After a row delete it SHALL show a
success toast with Undo for 10 s; Undo SHALL restore the row through the
OpenRegister trash endpoint and refresh the list. `feedback: false` in the
widget `content` SHALL suppress both toasts.

#### Scenario: One toast on create

- **GIVEN** an object-list widget with "+ Add"
- **WHEN** the user saves the create dialog
- **THEN** exactly one success toast renders

#### Scenario: Delete undone

- **GIVEN** a row deleted from the widget
- **WHEN** the user clicks Undo in the toast
- **THEN** the row is restored from the trash and appears in the list again

@e2e include Delete a row from an object-list widget; click Undo; assert the row is back and the trash restore request was made.
