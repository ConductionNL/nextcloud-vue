# CnActionButtons

The declarative **header-actions surface** (#91 Wave 3). Renders a page's
`headerActions[]` as buttons and owns the two action behaviours the
one-shot [`dispatchAction`](../utilities/dispatch-action.md) can't provide
alone: a schema-driven **create dialog** (`open-form`) and a stateful
two-way **toggle**. Every other action type routes through the shared
dispatcher — with a confirm gate first when the action asks for it.

`CnDashboardPage` and `CnDetailPage` mount this automatically from their
`headerActions` prop (which `CnPageRenderer` fills from
`pages[].config.headerActions`); you rarely instantiate it directly.

## Action types

| `type` | Behaviour |
|--------|-----------|
| `open-form` | Fetches the action's `schema` through the object store and mounts `CnFormDialog`; saves the new object on confirm, toasts, bumps `cn:page:refresh`, and navigates to `onSuccessRoute` when set. Optional `props` seeds fixed field values, `includeFields` / `excludeFields` / `fieldOverrides` narrow what the button asks for, `createOverride` names a registry handler that owns the persist, `layoutFrom` (`{ key, handler }`) lays a layout served for the value one field holds over the form (see CnFormDialog), `draftFrom` (`{ key, handler }`) offers a draft served for that value (see CnFormDialog), and `advanced: true` swaps in the properties/JSON table. `preloadedDefinitions` (set at runtime, not in a manifest) hands the dialog definition records the caller already read, so it does not read them again. |
| `toggle` | Two-way state button: GETs `stateSource` on mount, renders `labelOn` / `labelOff`, and on click writes the flipped value **optimistically** (reverting on failure). |
| `transition` | Moves the page's record through its lifecycle via OpenRegister's `/transition` endpoint, the same path (and guards) as a stage click. `to` names the target state (the button takes whichever offered move reaches it) or `transition` names the action key(s). The button reads `/available-actions` once per record: it is hidden while its move is not offered and disabled, with the guard's sentence as tooltip, while the move is `blocked`. `reason` (`true` or `{ field?, label?, required?, placeholder? }`) asks for a reason first, sent as the move's `comment`; inputs the move declares itself (a closing result) are asked in the same dialog. On success it toasts (`successMessage`) and sends `cn:page:refresh`. |
| `api-call` | POST/PUT `url` + success/error toast + page refresh — via `dispatchAction`. `payload` (preferred, deep @-token resolution) or `params` (legacy, shallow) supplies the JSON body; `download: true` requests a blob response and triggers a browser file download instead (no auto-refresh unless `refresh: true`). See [dispatchAction](../utilities/dispatch-action.md#api-call-wave-3-91). |
| `agent` | Run a governed hermiq agent against the page object (hermiq#41). POSTs `{ register, schema, objectId, resultField?, skill?, prompt? }` to `/apps/hermiq/api/agents/{agent}/run-on-object` — `register` / `schema` / `objectId` default to the page's `@register` / `@schema` / `@objectId` context. A first-class companion to `api-call` (still the fallback for a bespoke body); hermiq is not hard-required — an app-level 404 toasts "Agent runtime unavailable". See [dispatchAction](../utilities/dispatch-action.md#agent-hermiq41). |
| `object-op` | On a detail page (an object context is provided), `op: "delete"` or `"patch"` acts on the page's own record through the shared object store (`register` / `schema` default to the page's). With `confirm: true` the confirm dialog runs first (`confirmTitle`, `confirmMessage`; pair two actions with opposite `visibleWhen` for a stronger warning on some records). A delete toasts `successMessage` (default "Deleted") and leaves for `onSuccessRoute`, or goes back when none is named; a patch toasts and reloads the page; a refused write toasts `errorMessage` and stays. |
| `navigate` / `open-page` | Rendered as a real link, so it can be middle-clicked, opened in a new tab or copied: an external `navigate` target opens in a new tab, an in-app target (or `open-page` route name) gets the router-resolved `href` and a plain click routes in place. A `confirm: true` action, one carrying an `onSelect` function, or one whose route the router cannot resolve stays a button routed through `dispatchAction`. In `display: "menu"` an in-app link is published as a `run()` entry, not an `href`. |
| `open-modal` / `refresh` / `handler` | Routed through `dispatchAction` (the pre-bound `cnDispatchAction` when mounted under `CnPageRenderer`; elsewhere, such as the navigation's primary action, with the router, `cnRegistry` and CnAppRoot's `cnOpenModal`, so `open-modal` opens the registered modal over the current page). |

An entry with **`href`** (any type) is a real link and is never dispatched: an anchor button in the bar, an `NcActionLink` in a menu, with `target` as its anchor target. This component uses `href` as given, so it must be a finished URL. A manifest `headerActions[]` entry on a detail or dashboard page may carry `href` too; the page resolves an instance path through `generateUrl()` and sets `target` (`_self` unless the manifest says `_blank`) before handing it over — see [CnIndexPage](./cn-index-page.md#header-actions-that-are-links-href).

Every action may carry a **`visibleWhen`** predicate (the shared banner
shape — `{ endpoint \| source \| field, op, value }`) evaluated against the
page / object context. A hidden action simply doesn't render. The
`field`-only *local* form gates on the loaded record
(`{ field: "state", op: "eq", value: "pending" }`), so a detail action can
show only in the right lifecycle state — no request.

**`appInstalled`** is a precondition rather than a mode: it names the Nextcloud
app that backs the action, and it is checked before anything else. On its own it
is the whole condition (`{ "appInstalled": "humaniq" }`); combined with a
`field` / `endpoint` / `source` it gates that mode as well, so both must hold.

It exists because the manifest menu's `visibleIf` already spoke this word and
`visibleWhen` did not. An author who wrote `{ "appInstalled": "humaniq" }` here
got a condition with no `field`, which the predicate rejects as malformed and
hides — so the button never appeared and nothing said why. An action that writes
into a sibling app should carry it, so an install without that app sees no
button rather than a form that saves nowhere.

A `confirm: true` action opens `CnConfirmDialog` **before** dispatching
(the object-op precedent).

### A confirmation that names what the act touches

`confirmCounts` maps a key to an OpenRegister list (`{ register, schema, filter }`)
or an endpoint (`{ url, params }`). Each is counted when the confirmation opens
and fills `{count.<key>}` in `confirmMessage`; `{object.<path>}` fills from the
page's record. When a count cannot be read the dialog shows
`confirmMessageWithoutCounts`, never a raw token. A source with `zeroWhenMissing: true` counts an unresolved token or a 404 as 0.

```json
{ "id": "contact-delete", "type": "api-call", "method": "DELETE", "confirm": true,
  "confirmMessage": "{object.fullName} is on {count.cases} cases and {count.tickets} tickets.",
  "confirmMessageWithoutCounts": "Delete this contact?",
  "confirmCounts": {
    "cases": { "register": "dossiq", "schema": "case", "filter": { "requester": "@objectId" } },
    "tickets": { "url": "/apps/dossiq/api/parties/open-tickets/list", "params": { "key": "@object.masterEntityRef" }, "zeroWhenMissing": true }
  } }
```

## Config

```jsonc
"headerActions": [
  { "id": "new-lead", "label": "New lead", "type": "open-form",
    "register": "crm", "schema": "lead", "onSuccessRoute": "Leads", "variant": "primary" },

  { "id": "approve", "label": "Approve", "type": "api-call",
    "url": "/apps/shillinq/api/payment-runs/@objectId/approve", "confirm": true,
    "successMessage": "Payment run approved",
    "visibleWhen": { "field": "state", "op": "eq", "value": "pending" } },

  { "id": "summarise", "label": "Summarise with AI", "type": "agent",
    "agent": "b2c3d4e5-…", "skill": "summarise-v1",
    "prompt": "Summarise @object.title for a busy account manager.",
    "resultField": "aiSummary", "confirm": true, "successMessage": "Summary queued",
    "visibleWhen": { "field": "state", "op": "eq", "value": "open" } },

  { "id": "werkplek-open", "type": "toggle",
    "labelOn": "Werkplek open", "labelOff": "Werkplek gesloten",
    "stateSource": { "url": "/apps/pipelinq/api/werkplek/@objectId/state", "responsePath": "open" },
    "field": "open", "writeUrl": "/apps/pipelinq/api/werkplek/@objectId/state", "method": "PUT" }
]
```

### Which dialog opens

`open-form` mounts the plain `CnFormDialog`. A header button that says New
case is aimed at someone filing one, not at someone inspecting the schema,
and `CnIndexPage` already defaults the same way. Set `advanced: true` on the
action for the properties and JSON table instead.

### Narrowing what the button asks for

One schema backs two surfaces. The detail page edits all of it; the header
button collects what someone filing a new one types. `includeFields`,
`excludeFields` and `fieldOverrides` are forwarded straight to the dialog, so
the narrowing lives beside the button rather than forcing the schema to
choose which surface it serves.

```jsonc
{ "id": "new-case", "label": "New case", "type": "open-form",
  "register": "dossiq", "schema": "case",
  "includeFields": ["caseType", "title", "description", "assignee",
                    "priority", "startDate"],
  "onSuccessRoute": "CaseDetail" }
```

A schema property may also declare `x-openregister-extends-form`, in which
case picking its value adds that value's own fields to the form and the
answers are written to the declared value schema after the object is saved.
See [fields the data decides](../utilities/dynamic-form-fields.md).

### Creating objects the bare form can't

Two optional keys on an `open-form` action cover schemas a plain create
cannot satisfy:

- **`props`** seeds fixed field values into the create form (via
  the dialog's `initialData`). This is how ONE schema backs
  several buttons — "New request" and "New complaint" both open the
  `ticket` form, each fixing its own `ticketType`. It seeds a create; it
  does not turn the dialog into an edit.

  Seed values go through the **same token grammar as filters**, so an action
  on a detail page can stamp the record it belongs to:
  `"props": { "domainObjectRef": "@objectId", "domainObjectType": "dossiq:case" }`.
  Without that resolution the literal string `@objectId` is saved, and a
  foreign key pointing at nothing is a defect that surfaces only in whatever
  reads it later.
- **`createOverride`** names a registry handler that owns the persist
  instead of `objectStore.saveObject`, resolved exactly as CnIndexPage
  resolves its `createOverride` prop (a `kind: 'create-override'` entry's
  `.handler`, a function-valued registry entry, or a function in the legacy
  `customComponents` map). Reach for it when the schema requires a field
  the form cannot supply — a server-minted foreign key, say — where a
  straight save would 400.

```jsonc
{ "id": "new-request", "label": "New request", "type": "open-form",
  "register": "pipelinq", "schema": "ticket",
  "props": { "ticketType": "request" },
  "onSuccessRoute": "TicketDetail", "variant": "primary" },

{ "id": "new-client", "label": "New client", "type": "open-form",
  "register": "pipelinq", "schema": "client",
  "createOverride": "createClientContactAware",
  "onSuccessRoute": "ClientDetail" }
```

An `agent` action's `register` / `schema` / `objectId` are omitted above —
they default to the detail page's object context. A page with no object
context must declare them explicitly.

`url` / `writeUrl` / `stateSource.url` interpolate `@objectId`,
`@object.<field>`, `@workspace.<key>`, `@config.<key>` tokens, and the
literal `{objectId}` brace form; an `api-call`'s `payload` runs the SAME
grammar recursively at any nesting depth (objects/arrays of objects —
e.g. `{ dataRefs: [{ id: '@objectId' }] }`), while the legacy `params`
only resolves one level deep. The object context comes from either
`CnDetailPage`'s `cnObjectContext` or `CnPageRenderer`'s
`cnDetailObjectContext` holder, so a detail action resolves against the
current record without extra wiring.

### Acting on a looked-up record (`resolve`)

An `api-call` or `navigate` action can act on a record it looks up first, such as a programme's open cycle (board PqProject, "Close cycle"). `resolve` names the register, schema and filter (filter values take the token grammar, so `@objectId` is the page's record); the first match is `@resolved.<field>` in `url`, `target` and `payload`. Schema 2.188.0.

### Quick actions into another app

An `open-form` takes `resolve` too, so a create form can be seeded from a record the page does not hold: a note on the
caller's running case. `@resolved.<path>` fills its `props`, and the record is looked up again when the form opens.
`{resolved.<path>}` in any resolved action's label is filled after translation ("Note on case `{resolved.reference}`");
without a record the token is left out.

`requires` checks the reader's rights before the action writes. Its `register` and `schema` take `@config.<key>` and `@object.<field>` (a register the app only knows at runtime; while one has no value the action is refused). `true` takes the action's own `register` and
`schema` with action `create`; a block names them: `{ register, schema, action?, whenDenied? }` (`action` is one of
`create`, `read`, `update`, `delete`, `list`; `whenDenied` is `disable`, the default, or `hide`). The answer comes from
OpenRegister's effective scopes (`/apps/openregister/api/scopes?register=&schema=`), once per pair while the page is
open, and again, uncached, when the action is pressed. Refused, the action is disabled with `requiresReason` as its
title; a press shows the reason and opens or posts nothing. A failed read counts as refused. The server still decides
every write; the check spares the reader a form they cannot save. Schema 2.205.0.

```json
{
  "id": "note-on-case",
  "type": "open-form",
  "label": "Note on case {resolved.reference}",
  "register": "cases",
  "schema": "note",
  "resolve": { "register": "cases", "schema": "case", "filter": { "client": "@object.client", "status": "open" }, "unresolved": "hide" },
  "props": { "case": "@resolved.id" },
  "requires": true,
  "requiresReason": "You may not add notes to cases."
}
```

```json
{ "id": "close-cycle", "label": "Close cycle", "type": "api-call", "confirm": true,
  "url": "/apps/pipelinq/api/cycles/@resolved.id/close",
  "resolve": { "register": "pipelinq", "schema": "cycle",
    "filter": { "programme": "@objectId", "status": "open" },
    "unresolved": "disable", "reason": "There is no open cycle" } }
```

The record is looked up when the actions render and again when the action runs, so it never acts on a record that changed in between. Without a match the button is disabled with `reason` as its title (`unresolved: "hide"` hides it instead), and a dispatch that finds nothing shows `reason` as an error and does not call.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `actions` | `Array` | `[]` | The declarative `headerActions[]` entries. |
| `inline` | `Number` | `0` | How many collapsible actions stay as buttons; the rest fall into one `···` menu. `0` renders every action as a button (the pre-existing behaviour). |
| `overflowLabel` | `String` | `''` | Name for the overflow menu. Empty falls back to a translated "Actions". |
| `overflowOnly` | `Boolean` | `false` | Every collapsible action in the overflow menu and none as a button; the trigger is icon only. |
| `overflowAriaLabel` | `String` | `''` | The accessible name of that icon-only trigger; empty falls back to the overflow label. |
| `router` | `Object` | `null` | Explicit Vue Router for `navigate` / `onSuccessRoute` (falls back to `this.$router`). |
| `display` | `String` | `'buttons'` | Where the actions are drawn. `buttons` puts one `NcButton` per action in the host's header. `menu` draws none and emits `entries` instead, so the host can render them inside an overflow menu while this component keeps owning the dialogs. |

## Variants

`variant` styles a button: `primary`, `secondary` (the default), `tertiary`,
`error` (filled red, for the button that confirms a destructive step) and
`error-outline` (white with a red border and red text, for a red action that
is not the main one, such as reversing a payment).

## Overflow and sub-actions

`inline` caps how many actions stay visible as buttons. It defaults to `0`,
meaning no cap — so a consumer that never sets it keeps every action as a
button and no `···` menu is rendered at all.

Three shapes are never collapsed, and never consume one of the N slots:

| Shape | Why |
|-------|-----|
| `variant: "primary"` | `NcActions` paints all of its inline actions with one shared `variant`, so a single primary among them cannot be expressed. |
| carries `children` | `NcActions` cannot nest another `NcActions`. |
| `type: "toggle"` | Its state lives in its own button. |

An action with `children[]` renders its own chevron dropdown beside its
button — deliberately not folded into the page's one overflow menu, since a
list that grows per record (app versions, say) would swamp it. Children take
the same descriptor shape, including `visibleWhen`, and `childrenLabel` names
the dropdown when the parent's own label is not what you want announced.

```json
{ "id": "open-app", "label": "Open app", "variant": "primary",
  "type": "open-page", "target": "/apps/petstore",
  "childrenLabel": "Open a version",
  "children": [
    { "id": "v-1-2", "label": "Open v1.2", "type": "open-page", "target": "/apps/petstore?v=1.2" }
  ] }
```

A parent component composing entries in JS may set `onSelect` to a function
instead of a dispatch `type`; it runs after the confirm gate like any
dispatched action. Manifest JSON cannot carry a function, so the declarative
path is unaffected — `CnDetailPage` uses it to fold its own Edit button in.

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `created` | the created object | Emitted after an `open-form` action saves. `CnDetailPage` wires this to reload the record. |
| `entries` | one descriptor per visible action | `display: "menu"` only. Fires whenever the visible actions, their toggle state or their pending flags change. Each descriptor carries `id`, `label`, `iconName`, `iconClass`, `disabled`, `pressed`, `testid` and a pre-bound `run()`. |

### Drawing the actions in a menu

`display="menu"` exists because `NcActions` keeps only `NcAction*` vnodes out
of its default slot: a wrapper component placed inside the menu renders
nothing at all, silently. So the host draws the entries and this component
keeps the dialogs.

```vue
<CnActionsMenu ...>
  <template v-if="menuHeaderActions.length" #primary-items>
    <NcActionButton
      v-for="entry in menuHeaderActions"
      :key="entry.id"
      :data-testid="entry.testid"
      :disabled="entry.disabled"
      :close-after-click="true"
      @click="entry.run()">
      {{ entry.label }}
    </NcActionButton>
    <NcActionSeparator />
  </template>
</CnActionsMenu>
<CnActionButtons
  :actions="headerActions"
  display="menu"
  @entries="menuHeaderActions = $event" />
```

This is what `CnDetailPage` does with a page's manifest `headerActions`.

## Notes

- Renders nothing when every action is hidden by `visibleWhen` — safe to
  declare on any page.
- `toggle` is intentionally **not** dispatchable through `dispatchAction`
  (it needs mounted state); dispatching one warns and no-ops.

## Disabled, with the reason why

An action with `disabledWhen` stays drawn but is disabled while that condition holds, in the `visibleWhen` shape (an endpoint, a source, reader groups, an installed app or a field of the record). `disabledReason`, translated, says why: as the button's tooltip, or as the line under the entry in a menu. A disabled action does not run.

```json
{ "id": "send-link", "label": "Send payment link", "type": "api-call", "url": "/apps/shillinq/api/payment-links",
  "disabledWhen": { "endpoint": "/apps/shillinq/api/payment-adapter", "field": "active", "op": "eq", "value": false },
  "disabledReason": "The payment provider is not connected." }
```

Index page header actions take the same two keys.

