# CnObjectListWidget

Object list / table widget. Fetches a page of OpenRegister objects (register + schema + filter + sort + limit) at runtime and renders them as a compact column table. Registered under the `object-list` type (and aliased as `table`) and configured by [`CnObjectListWidgetForm`](./cn-object-list-widget-form.md).

On detail pages the widget is **cell-budgeted** (ADR-062): it renders as many rows as fit its grid cell, then a "View all (N)" footer instead of a nested scrollbar. On surfaces without a fixed-height cell (dashboards) every fetched row renders, as before. A list that shares its cell with other content opts out with `"fit": false`; see [Stacked lists](#stacked-lists-fit-false) below.

## Content shape

```json
{
  "register": "pipelinq",
  "schema": "lead",
  "filter": {},
  "sort": { "field": "created", "dir": "desc" },
  "limit": 25,
  "extend": ["informatieobject"],
  "columns": [{ "key": "title", "label": "Title" }],
  "rowActions": [
    { "label": "Versions", "icon": "History", "type": "open-modal", "target": "VersionHistoryPanel" }
  ],
  "dropZone": { "type": "open-modal", "target": "DocumentMetadataDialog", "label": "Drop documents here" },
  "emptyText": "No leads yet",
  "viewAllRoute": "leads-index",
  "viewAllQuery": { "customer": "@objectId" },
  "fit": true
}
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `object` | `{}` | The list config blob (`register`, `schema`, `filter`, `sort`, `limit`, `extend`, `columns`, `rowActions`, `dropZone`, `rowRoute`, `prompt`, `emptyText`, `viewAllRoute`, `viewAllQuery`, `fit`, `children`). |
| `presetRows` | `Array` | `null` | Rows handed in instead of fetched. The list reads nothing itself and emits `rows-stale` where it would read again. A `children` list feeds its nested lists this way. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `row-click` | `(object, event)` | The clicked object row and the native click event. With `rowRoute`, a ctrl/cmd/shift click opens the row in a new tab. A middle click emits `row-aux-click` instead. |
| `rows-stale` | none | With `presetRows`: the rows are out of date after a write or a refused reorder; the owner hands in new ones. |
| `row-aux-click` | `(object, event)` | The middle-clicked object row and the native auxclick event. With `rowRoute`, the row opens in a new tab. |
| `view-all` | `{ total: number }` | The "View all (N)" footer was clicked. The footer is a real link to `viewAllRoute`, so it can be opened in a new tab. |
| `files-dropped` | `File[]` | Files were dropped on a widget declaring `dropZone`. |

## Notes

- `columns[]` maps object property keys to table headers; each row links through to the object when a route is resolvable.
- `limit` is a **fetch cap** (default 25), not a render promise — the visible row count fits the host cell, unless `fit` is `false`. A list inside a tab panel does not own the cell, so it renders every fetched row, as on a dashboard; `fit: true` brings the fit back there.
- An empty collection renders a compact one-line empty state (`emptyText`), never a full-height void.
- `viewAllRoute` names a page id; `viewAllQuery` values are token-resolved (`@objectId` / `@object.<field>` / `@workspace.<key>`) so the target index opens pre-scoped.
- The `table` registry alias uses the same renderer.
- `filter` values may use the filter tokens. `@myGroups` is the ids of the groups the reader is in, sent as an IN filter (`assignedGroup[]=a&assignedGroup[]=b`), so `{ "assignedGroup": "@myGroups", "assignee": "IS NULL" }` is the unclaimed work of the reader's teams. While the groups load, and for a reader in no group, the list does not fetch and shows its `prompt`: an empty IN list would match every row. Set `content.prompt` to say what that means for your list.

### Reading several fields off one reference: `extend`

A column key may be dotted (`informatieobject.title`), and `CnDataTable` reads
it as a path into the row. A reference property holds a **uuid string** at that
key, so without asking the server to inline the referenced object the path
resolves to nothing — and six columns off one reference produce six blank or
identical cells, with nothing logged and nothing failing.

`content.extend` is the OpenRegister `_extend[]` list sent with the fetch. With
`"extend": ["informatieobject"]` the referenced object rides the row and every
dotted column resolves.

Use `extend` when you need **several fields** off the same reference. For a
single label, the cheaper answer is the built-in `fkResolve` cell widget
(`widget: "fkResolve"`, `widgetProps: { register, schema, labelField }`), which
resolves one label per column through the shared object store.

### Stacked lists: `fit: false`

The cell budget measures from where the **table starts** to the bottom of the
grid cell. That is right for a list that owns its cell. It is wrong for a list
stacked below other content in the same cell, such as the second or third
section of a tabbed panel: the table starts near the bottom, the budget floors
to one row, and the rest are clipped.

It fails quietly. On one live case page an Objects table began 584px down a
696px cell, showed one of the two objects the server had returned, and no
"+1 more" footer was visible to say a row had been hidden.

`"fit": false` renders every fetched row and lets the container scroll. Only an
explicit `false` opts out, so a manifest that never sets the key keeps the
ADR-062 behaviour unchanged. `limit` still caps the fetch and the pager still
pages, so a long collection stays bounded.

A container that stacks several widgets in one cell should set it on each child
rather than leaving it to each manifest author: the next list moved below
another one is the one that forgets.

### Footer links: `footerLinks`

`footerLinks` ends the list with a row of links, each with an optional muted note (DqZaakGerelateerd):

```json
"footerLinks": [
  { "label": "All cases on this object", "route": "Cases", "query": { "object": "@objectId" } },
  { "label": "Manage object types", "href": "/index.php/settings/admin/dossiq", "note": "(administrators only)", "group": "admin" }
]
```

A `route` link names a page id; its `query` values are token-resolved as `viewAllQuery`'s are, and it follows the router (a modified click opens a new tab). An `href` link is a plain link. Labels and notes go through the host translate. A link with `group` shows only to members of that group.

### Row actions

`content.rowActions[]` takes entries in the unified manifest action shape
(`handler`, `open-modal`, `open-page`, `navigate`, …) and renders them per row
through [`CnRowActions`](./cn-row-actions.md). A `handler` action receives the
row as its final argument. `destructive: true` colours the entry as a
destructive one. Declaring no `rowActions` leaves the table exactly as it was —
the trailing actions column is only painted when the slot is supplied.

Actions carry **intent, not authority**: OpenRegister RBAC decides what a write
may actually do.

An action with `inline: true` is drawn as a pill beside the row's menu instead
of inside it, filled with `variant: "primary"` and tonal otherwise, and the
inline ones come first. `visibleWhen` (`{ field, value }`) decides per row
whether an action shows, so each row draws only the pills that hold for it. A
`patch` action (`set: { field: value }`, `@user` is the signed-in user) saves
those keys on the row's object; the row then shows its new values. Board
conduction/WidgetChrome, Klanttickets:

```json
"rowActions": [
  { "label": "Oppakken", "inline": true, "variant": "primary", "visibleWhen": { "field": "status", "value": "new" }, "type": "patch", "set": { "status": "in_progress", "assignee": "@user" } },
  { "label": "Beantwoorden", "inline": true, "visibleWhen": { "field": "status", "value": "in_progress" }, "type": "navigate", "target": "/index.php/apps/pipelinq/tickets/{id}" }
]
```

### Row tokens

A row action reads the row it runs on: `@row.<field>` and `{field}` (dot paths) in its `target`, `url`, `payload`, `params`, `props`, `query` or `filename` fill from the row; `{objectId}` and the page's `@`-tokens still read the page. A `navigate` action whose target holds a row token is a link per row:

```json
"rowActions": [
  { "label": "All cases on this object", "type": "navigate", "target": "/cases?object=@row.id" }
]
```

A value filled into a `target` or `url` is URL-encoded (an object URL holds `?` and `&`). A `navigate` action can also name a page by `route` with a `query`; the query's row tokens fill raw, because the router encodes them:

```json
{ "label": "All cases on this object", "type": "navigate", "route": "Cases", "query": { "_related[caseObject][case][objectUrl]": "{objectUrl}" } }
```

### Drop zone

`content.dropZone` is one action of that same shape, dispatched when files are
dropped on the widget. While a file drag is over the widget an overlay is
painted (`dropZone.label` overrides its copy).

The dropped `File[]` reaches the action two ways, because the action types take
input differently: a `handler` action gets the array as its final argument, and
an `open-modal` action gets it as `props.files`. The widget also emits
`files-dropped` for a host that would rather handle the drop itself.

Nothing is uploaded here. The widget reads no file content and calls no write
endpoint — whoever receives the files decides where they are stored, the same
split the form file field keeps. A drag carrying anything other than files is
ignored and falls through to the browser.

### Create defaults from the page

`createDefaults` values resolve the same tokens as `filter`: `{ "caseType": "@objectId" }` starts a new row on the page's object. When the server refuses the create, the dialog shows the server's own message.

### Edit in place: `editable`

`formTitle` names the list's create/edit dialog instead of "Create \{schema\}" / "Edit \{schema\}": a string for both, or `{ create, edit }` per mode, through the host `cnTranslate`.

`editable: true` gives every row an Edit action that opens the list's own form (the one Add opens, with `formFieldOverrides`, `formIncludeFields` and the rest) filled with the row. The save is a PATCH of the keys the form changed, so the keys it does not show keep their stored value, and nothing is written when nothing changed. A refusal shows the server's message in the dialog. The widget emits `updated` with `{ id, changes }`.

`deletable: true` adds a Delete row action for the list's own schema. The toast offers Undo; a refusal toasts the server's message.

A declared `object-op` patch row action writes only its `values` too, through the store's `patchObject`.

### Reorder: `reorder`

`reorder: { "field": "order" }` lists the rows in the order a field of their own records holds, as the statuses of a case type. The reader drags a row to another place, or uses its Move up and Move down actions. The rows are renumbered from 1 (from the page's first place on a later page), and only that field is written, as a PATCH, and only on the rows whose number changed, so every other key of a row keeps its value. The new place is read out ("Intake moved to place 2 of 6"). When the server refuses (a case type must keep a final status), its message is read out and the list is read again. A new row starts last (`order` = list length + 1). A grouped list does not reorder.

### Child rows: `children`

`children` shows each row's child records under it, as the lessons of each module of a course. It takes the same keys as the list itself (`schema`, `register`, `columns`, `reorder`, `rowActions`, `editable`, `deletable`, `addLabel`, `extend`, `sort`, `limit`), and its `filter` names the link to the row with an `@row.<field>` token:

```json
{
  "register": "learniq",
  "schema": "course",
  "filter": { "parentCourseId": "@objectId" },
  "reorder": { "field": "order" },
  "children": {
    "schema": "lesson",
    "filter": { "courseId": "@row.id" },
    "columns": [{ "key": "name", "label": "Lesson" }],
    "reorder": { "field": "order" },
    "addLabel": "Add lesson"
  }
}
```

The children of every row come from one query, `courseId[]=<first row>&courseId[]=<second row>…` (read page by page, `limit` rows a page, 500 by default), so a list of twenty modules makes two requests, not twenty-one. Each row's children render as a nested list in a full-width row under it (CnDataTable's `#row-detail` slot), and that nested list does what a list does: reorder within its row, its own row actions, Add (the new child is on its row, with the link locked, and goes last), edit and delete. After a write in a nested list the parent reads the children again. `children.register` defaults to the list's own register. A grouped list shows no children. Give the child `columns` a `label` each: a column without one makes every nested list read the schema for its heading.

### A row action on its row: `@row.<field>`

A row action's `target` may name the row it is on with `@row.<field>` (`@row.id` reads `@self.id` when the row has no top-level `id`). The value is URI-encoded into the target before the action is dispatched:

```json
{ "type": "navigate", "label": "Compose", "target": "/courses/@objectId/lessons/@row.id/compose" }
```

### A list value in a filter

A filter value that is a list matches any of its values: `{ "learnerId": ["a", "b"] }` is sent as `learnerId[]=a&learnerId[]=b`, which OpenRegister reads as `IN`. An empty list is left out.

### Create affordance

The widget renders a **"+ Add"** footer button (and the detail-page card's
Actions menu carries the same **Add** entry, both calling the public
`openCreate()`). The dialog is a `CnFormDialog` over the target schema; the
list's resolved scalar filter values are merged in as defaults, so an
FK-scoped list creates pre-linked children (a task added on a case detail
already carries the case). Opt out with `content.allowCreate: false`; rename
with `content.addLabel`. Emits `created` with the sent payload.

`content.addPlacement` moves the Add: `"header"` draws it as a button in the
card's title row, `"menu"` hands it to the card's ⋯ menu (after the widget's
`menuActions`, icon from `content.addIcon`, default Plus) and draws no Add
button at all. `"menu"` only applies inside a card that takes menu actions
(CnWidgetWrapper's `cnWidgetMenuActions` registrar); elsewhere the Add stays
below the rows (widget-chrome REQ-WCH-001).

The form opens in the list's context: it receives the list's `register` (so a `$ref` field is a picker, not a text box) and `initialData` derived from the resolved filter. Only scalar filter keys the schema declares are used, after `@objectId`, `@me` and `@workspace.*` tokens resolve; operator keys such as `deadline[lt]` and unknown keys are dropped. Those prefilled parent fields render read-only with their label unless `content.lockFilterFields` is `false` (default `true`). `content.createDefaults` (an object of schema keys) merges over the filter-derived data for values a filter cannot express, for example `{ "direction": "outbound" }`; defaults are never locked.

#### A create that goes through the app: `createAction`

When a record has to be created through the app rather than straight to the
object API (to validate it, or to derive it from the record on the page),
declare `content.createAction`: one action in the `rowActions` shape. Every
Add, the footer button, the empty state's button and the host card's menu
entry, then runs that action instead of opening the form, labelled with its
`label`.

Its `visibleWhen` is evaluated against the record of the page the list sits
on. While it fails, every Add is hidden. While the record is still loading,
the Add stays hidden too, so it does not appear and then vanish.
`hiddenNote` says why in the Add's place: a string, or a list of
`{ when, text }` where the first entry whose `when` holds is shown. Both go
through the app's translate.

```json
"createAction": {
  "type": "open-modal",
  "target": "SubCaseCreateModal",
  "label": "Create sub-case",
  "props": { "parentCase": "@objectId" },
  "visibleWhen": { "all": [
    { "field": "endDate", "op": "empty" },
    { "field": "parentCase", "op": "empty" }
  ] },
  "hiddenNote": [
    { "when": { "field": "parentCase", "op": "notEmpty" }, "text": "Sub-cases cannot themselves have sub-cases." },
    { "when": { "field": "endDate", "op": "notEmpty" }, "text": "This case is closed; sub-cases can no longer be added." }
  ]
}
```

The action's own work, including refreshing the list after it saved, is the
action's: a modal emits the page refresh (`cn:page:refresh`) when it is done.

#### A list locked by its record: `editableWhen`

`content.editableWhen` is a condition on the record of the page the list sits
on, in the `visibleWhen` grammar. While it fails the list is read-only: no Add
(also no `addActions` or `createAction`), no Edit or Delete row action, no
reorder. While the record is still loading the list stays locked. `lockedNote`
is shown in the Add's place to say why, through the app's translate.

```json
"editableWhen": { "field": "status", "op": "eq", "value": "draft" },
"lockedNote": "This quote is sent and cannot be edited. Create a new version to make changes."
```

#### Filter chips with counts: `filterChips`

`content.filterChips` draws a chip row above the table: All, then one chip per
entry with the number of loaded rows its `when` condition holds for (the
`visibleWhen` shape, `all` and `any` included). Picking a chip narrows the
rendered rows to those, client-side; Clear filter on an empty result returns
to All. `label` names the chip row for assistive technology (default
"Filter"), `allLabel` replaces "All"; every label goes through the app's
translate (stackiq board SkStandards).

```json
"filterChips": {
  "label": "Support",
  "chips": [
    { "id": "verified", "label": "Verified", "when": { "all": [{ "field": "verifiedBy", "op": "notEmpty" }, { "field": "result", "op": "neq", "value": "does-not-meet" }] } },
    { "id": "claimed", "label": "Claimed", "when": { "all": [{ "field": "verifiedBy", "op": "empty" }, { "field": "result", "op": "neq", "value": "does-not-meet" }] } }
  ]
}
```

#### A roll-up line: `summary`

`content.summary` is one line under the rows. `{total}` is the number of
loaded rows, and each key of `counts` is the number of loaded rows its
condition (the `visibleWhen` shape) holds for. The text goes through the
app's translate before the numbers are filled in, so a catalogue entry keeps
its placeholders. Nothing is drawn over an empty list.

```json
"summary": {
  "text": "({completed}/{total} completed)",
  "counts": { "completed": { "field": "endDate", "op": "notEmpty" } }
}
```

`content.pager: false` shows the first page only: no pager and no "+N more" line, for a short list whose header link leads to the rest.

`content.hideHeader: true` drops the table's column header row (CnDataTable's `hideHeader`), for a short list that reads as rows rather than as a table.

`content.tableBleed: true` runs the table edge to edge in its card. In the board look the table goes under the detail card's 22px side padding and its outer cells take that padding, so the column text lines up with the card title (DqZaakContact "Contactmomenten op deze zaak"). Without it the table stays inside the card's padding (DqTenant "Mandaten"). `content.tableFrame: true` draws the table in a frame inside the card's padding, as the Pipelinq POS and lead boards do (PqKassabon "Regels"): in the board look a 1px frame with an 8px radius, a white head with a rule under it, 18px outer insets and a rule under every row but the last. Off by default. `content.headerSubtitle` is the muted line under the card title with the list's counts: `{total}` (the list's total), `{count:<field>=<value>}` (the loaded rows whose field reads that value) and `{sum:<field>}` (that numeric field added up over the loaded rows), through the host translate (DqZaakContact "4 vastgelegd"). A token followed by word forms, `{total|zaak|zaken}` (one, other) or `{total|geen zaken|zaak|zaken}` (zero, one, other), reads the form for its number instead of the number.
`content.headerNote` takes the same counts beside the card title instead of under it, as a record list's `headerNote` ("4 vastgelegd" at the right of DqZaakContact's "Contactmomenten op deze zaak").

`content.rowTitle` sets how the table draws its title column, as CnDataTable's `rowTitle`: `link` (the default), `plain` or `text`. `text` is an ordinary cell for a log table whose first column is a date (DqZaakContact's contact moments, with a `date` column `widgetProps: { short: true, showTime: true }` and the channel as `iconLabel` with `widgetProps.icons`).

`content.showUnreadRows: false` draws an unread record (`@self.unread`) like any other row: no unread dot before the title and no bold row. Unset or true keeps the marking, as CnDataTable's `showUnread`. A team overview whose reader is not the record's handler sets it off.

`content.rowMark` marks each row with a 4px bar at its start in the colour of a date's due state, as CnDataTable's `rowMark`: a due rule `{ field, soonDays?, variantWhen? }` (the shape of the board views' due rules). Overdue rows draw the error colour, rows due within `soonDays` (default 3) or matching a `warning` rule the warning colour, the rest the primary colour; a row without a readable date draws none. Example: `"rowMark": { "field": "slaDeadline", "variantWhen": [{ "op": "lt", "value": 0, "variant": "error" }, { "op": "lte", "value": 7, "variant": "warning" }] }`. Add `mutedWhen` (a condition `{ field, op?, value? }` or a list of them, the `rowClass` `when` shape) to draw the muted bar (`--cn-row-mark-muted`, default the max-contrast text grey) on a row that is paused rather than late, whatever its date: `"mutedWhen": { "field": "pauseWaitingOn", "op": "notEmpty" }`. Without `mutedWhen` nothing changes.

A column with `countFrom: { register, schema, filter? }` shows, per row, the total of that related list as a pill ("None" for 0), as on the index page. `@row.<field>` in `filter` takes the row's value, for example `{ "roleType": "@row.id" }`; the shown rows are counted in one batch, and a row whose token is empty, or whose count fails, shows nothing (dossiq role types 'In gebruik').

A column's `cellClass` reaches the table: `"cn-cell--wrap"` wraps a column of prose instead of cutting it off (DqZaakContact's Samenvatting). Add `"cn-cell--leading-normal"` next to it for a short value that wraps, so it keeps the table's normal line height (DqZaakAssistent's AI log).

The table never scrolls sideways inside its card. When its columns are wider than the card it is squeezed in two steps, each taken only while it still overflows: first the fit (one column takes what is left and is cut with an ellipsis, the others keep their content on one line; `grow: true` on a column picks which one), then a fixed layout (every column an equal share, text wrapped). `content.fitWidth: true` forces the first step on, `false` keeps the table's own layout (and its scrollbar).

#### A question before some creates: `confirmCreate`

Some values deserve a yes before they are written, such as a document that anyone may read. `content.confirmCreate` is a list of `{ when, text, confirmLabel? }`. `when` is a local visibleWhen condition (`{ field, op, value }`, `{ all: [...] }`, `{ any: [...] }`) evaluated against the values the create form is about to send. The first entry that holds is asked in a confirmation dialog, with `text` as the question and `confirmLabel` on the confirm button (default *Create*). Cancel returns to the form with everything still filled in. Nothing is posted until the user confirms. An entry without a `when` never matches. Edits are not asked.

```json
"confirmCreate": [
  {
    "when": { "all": [{ "field": "audience", "op": "eq", "value": "public" }, { "field": "documentType", "op": "eq", "value": "pentest" }] },
    "text": "Anyone can read this pentest report, also without an account. Publish it publicly?",
    "confirmLabel": "Publish publicly"
  }
]
```

## More than one Add, and totals under the list

`content.addActions` (`[{ label, icon?, createDefaults? }]`) offers extra adds beside the list's own. Each opens the same create form with its `createDefaults` merged over the list's, so one list of quote lines offers "Add product" (`createDefaults: { "kind": "catalogue" }`) and "Add own line" (`{ "kind": "own" }`), as board PqOfferte draws. In the board look they stand in the card's title row next to the Add; in the Nextcloud look they join the card's Actions menu and the footer. Labels go through the host translate.

`content.addVariant: "tonal"` draws the Add, the empty state's Add and the extra adds as the board's tonal pill (`cn-button--tonal`) instead of the wide tertiary button, also in a board card's title row, as board PqLead draws "Product toevoegen". Without it the Adds keep their look.

`content.totals` (`[{ label, path, format?, currency?, currencyField?, emphasis? }]`) ends the list with the totals of the record it sits on, in a box beside the `footnote`: a quote's subtotal, VAT and total under its lines. A label's `{path}` tokens are filled from the record after it is translated ("VAT \{vatRate\}%"). `format: "currency"` writes a money amount in the reader's language; `emphasis: true` sets a row apart with a rule above it (the total). A row without a value is left out.

## Sorting and filtering from the column heads

`content.sortable` (`true`, or the column keys) makes the column heads sort.
`content.filterable: true` gives them the index table's filter button. A
header sort or filter goes out with the list's own fetch, using the same
parameters as the index page (`title[like]=…`, `_order[field]`), and the list
starts again from page one. Without these keys the heads stay plain labels
(DqZaakContact "Datum", "Kanaal", "Richting", "Samenvatting").

## Write feedback

A row action of type `object-op` with `op: "delete"` toasts "Deleted \{title\}" with an Undo for ten seconds; Undo restores the row from the OpenRegister trash (`POST /apps/openregister/api/deleted/{id}/restore`) and refreshes the list, and a failed delete toasts an error. A create through the widget shows one toast, the create dialog's, never a second from the widget. `feedback: false` in the widget `content` suppresses the delete toasts.

## Rows that point at more than one schema

A relationship points at a contact or at an organisation. Three keys handle a list whose rows do that:

| Key | Meaning |
|-----|---------|
| `rowRouteField` + `rowRouteMap` | The row opens the page its field names: `{ "toType": ... }` with `{ "client": "ClientDetail", "contact": "ContactDetail" }`. Falls back to `rowRoute`. |
| `rowRouteIdField` | The row field whose value is the id the page opens (`toContact`), instead of the row's own id. |
| `attentionWhen` | A row condition, or a list of them, in the row-indicator grammar (`{ "field": "dueDate", "before": "now" }`, `{ "field": "status", "equals": "new" }`; date bounds take `now`, `now+30m`, `now-1d` or an ISO date). When any loaded row meets any condition, the `header` event carries `attention: true`, which a host passes to `CnWidgetWrapper`'s `needsAction`. |
| `groupOrder` | With `groupBy`: the group keys listed first, in this order (`["Organisatie", "Professioneel", "Familie"]`); other groups follow as the rows came. |
| `createEndpoint` | `{ url, bodyKey?, extra? }`: a new row is posted to this app endpoint instead of OpenRegister. With `bodyKey` the form values (plus the filter values) go under that key, beside `extra`: `{ "objectType": "contact", "object": { ... } }`. |

A column with `widget: "fkResolve"` takes `widgetProps.schemaFrom` (`{ field, map }`) to resolve the reference in the schema the row names.

## Row selection for a following card (`rowSelection`)

`"rowSelection": true` lets the reader select a row: a click selects it (and still opens `rowRoute` when one is set), and the selected row is marked. On a detail page the list publishes the rows it shows and the selected one under its widget id. A side card with `follows: { widget: "<this id>" }` then shows that row. See [CnDetailPage: a side card that follows a selected row](./cn-detail-page.md#a-side-card-that-follows-a-selected-row-follows).

## Rows from an app endpoint (`endpointSource`)

A list without `register`/`schema` can read all its rows from an app endpoint: `"endpointSource": { "url": "/apps/hermiq/api/ai-oversight/subject", "params": { "originApp": "dossiq", "subjectId": "@objectId", "limit": 25 } }` (DqZaakAssistent: what the assistant did on this case). Params take the same tokens as a filter. The rows are read at `responsePath` (default `results`), the count at `total`. A refusal shows the server's message. Set `allowCreate: false` on such a list: it owns no records. Its `export` can name an app endpoint as well: `"export": { "label": "Download", "url": "/apps/hermiq/api/ai-oversight/subject/export", "params": { "originApp": "dossiq", "subjectId": "@objectId" }, "group": "ai-oversight" }` downloads that URL instead of OpenRegister's export.

## A column that toggles through an endpoint (`toggle`)

`{ "key": "name", "label": "In the list", "formatter": "fieldShownInCaseList", "widgetProps": { "type": "checkbox" }, "toggle": { "url": "/apps/dossiq/api/case-types/@objectId/list-columns/{name}", "method": "PUT", "bodyKey": "shown", "ariaLabel": "Show {label} in the case list", "labelFormatter": "fieldTitle", "updatesRecord": true } }` draws the cell as a switch (a checkbox with `type: "checkbox"`) that sends `{ "shown": true|false }` to the endpoint, `{field}` filled from the row and `@objectId` from the page. `method` is PUT (default), POST or PATCH; `bodyKey` defaults to `value`. A formatter answering true or false gives the state. `ariaLabel` names each cell for screen readers, `{label}` being the row through the host formatter `labelFormatter`. With `updatesRecord` the endpoint answers the page's record, which the page takes over (so a formatter reading the page record shows the new state), and the cell is read only while the record cannot be edited. A refused write puts the cell back.

## Read-only rows from an endpoint (`readOnlyRows`)

`"readOnlyRows": { "url": "/apps/dossiq/api/case-types/@objectId/blueprint", "responsePath": "propertyDefinitions", "where": { "origin": ["inherited", "shared"] } }` adds, after the list's own rows, the rows an app endpoint answers that the list does not own (DqZaaktypeVelden: the fields a case type inherits from its parent). `where` keeps the rows whose field equals the value, or one of the values. Each added row is tagged `_readOnly`: it carries no row actions and a click on it opens nothing. A list that owns no rows but adds some shows them instead of its empty state; a failed read adds nothing. A cell formatter reads the row's own origin fields (`origin`, `originCaseTypeTitle`) to say where it came from.

## Completing rows from the list (`content.rowCheck`)

`content.rowCheck: { field, doneValue, undoneValue?, undo?, titleKey?, endpoint? }` adds a leading check column (CnDataTable's `rowCheck`), apart from the selection column. Checking a row saves `field` as `doneValue` with a PATCH through OpenRegister; the row keeps its done state for 600 ms, leaves the list, and an undo toast ("Taak afgerond", 6 seconds) saves the value it had before and puts the row back at its place. Unchecking a done row saves `undoneValue` and the row stays. A refused save keeps the row as it was and shows the error. `undo: false` leaves the toast out (board conduction/WidgetChrome, widget-chrome REQ-WCH-005). `endpoint` sends the save somewhere else: an app URL with `{id}` (it must start with `/apps/`), PATCHed with `{ [field]: value }`. Use it for a read-only projection such as `nc-task`, whose own object PATCH OpenRegister refuses: `"endpoint": "/apps/openregister/api/tasks/{id}"` writes on the user's own VTODO.

```json
{ "rowCheck": { "field": "status", "doneValue": "completed", "undoneValue": "needs-action" } }
```
