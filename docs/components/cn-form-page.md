---
sidebar_position: 14
---

# CnFormPage

A manifest-driven runtime form. Renders a flat `fields[]` array plus a submit button declared in `pages[].config` for `type: "form"` pages. Closes the gap that forces every consumer's runtime-form route (public surveys, "request a quote" pages, ticket-create routes that don't need a detail-page round-trip) onto `type: "custom"`.

Mounted automatically by `CnPageRenderer` when a manifest page declares `type: "form"`. Field rendering is delegated to `cnRenderFormField` from `@conduction/nextcloud-vue/composables` so the same input set `CnSettingsPage` uses (boolean, number, string, password, enum, json) is available without duplication, plus a form-only `file` type (see "File fields" below). Submit dispatch picks one of two paths depending on which prop is set:

- `submitEndpoint` — the page calls `axios[method](url, payload)` with `:paramName` segments resolved against `$route.params`.
- `submitHandler` — the page resolves the name in the customComponents registry and calls the resolved value with `(payload, $route, $router)`.

`payload` above is the **effective payload** — `formData` with any field currently hidden by a `visibleWhen` condition removed (see "Conditional fields" below).

**Wraps**: `CnPageHeader`, `NcButton`, `NcLoadingIcon`, plus the input components the field-renderer dispatches to (`NcCheckboxRadioSwitch`, `NcTextField`, `NcSelect`, `CnJsonViewer`, `CnFileField`, optionally `NcTextArea`).

Since manifest-form-logic, `type: "form"` pages also support multi-step wizards (`config.steps[]`), conditional field visibility (`fields[].visibleWhen`), and per-field validation rules (`fields[].validation`) — all three are additive: a manifest with none of them renders exactly as before.

## When to use this page type

| Surface | Page type |
|---------|-----------|
| Admin / config persistence (writes to `IAppConfig`) | `type: "settings"` (`CnSettingsPage`) |
| End-user form, single submit, manifest-declarable fields | `type: "form"` (this component) |
| Form *builder* / authoring UI (drag-drop questions, branching logic) | `type: "custom"` — bespoke component |
| Detail page editing on a known register/schema | `type: "detail"` (`CnDetailPage`) |

Use `type: "form"` when the entire route is "render this list of fields, send the result somewhere." If the form needs sections, save/discard chrome, or per-field IAppConfig persistence, reach for `type: "settings"` instead.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `recoverDraft` | Boolean | `false` | Keep what the user typed in the browser and offer it back when the form reopens (local only; nothing reaches the server). Off by default because a public form can run on a shared kiosk. A footer indicator (`aria-live="polite"`) reads Saving, then Saved just now. The draft is cleared after a successful submit. |
| `draftAppId` | String | `''` | The app the draft belongs to; part of the draft's storage key. |
| `draftUserId` | String | `''` | Who is typing; part of the storage key so a shared browser profile never leaks a draft between users. Empty: the signed-in Nextcloud user. |
| `draftScope` | String | `'form'` | Names this form in the draft's storage key (for example the form id), so two forms never share a draft. |
| `fields` | Array | `[]` | Form fields. Each MUST conform to the `formField` `$def`; optionally carries `visibleWhen` and `validation` (see below) |
| `requiredFields` | Array | `[]` | Extra required field keys from the host, merged with each field's `validation.required` |
| `steps` | Array | `[]` | Multi-step wizard groups: `{ id, title, description?, fields: string[] }[]`. `fields[]` entries are KEY REFERENCES into the `fields` prop. Empty (the default) renders today's single-step form unchanged — no step indicator, no Next/Back |
| `submitHandler` | String | `''` | Registered handler name resolved against the customComponents registry |
| `submitEndpoint` | String | `''` | URL the form data is dispatched to. `:paramName` segments resolve from `$route.params` |
| `loadEndpoint` | String | `''` | App endpoint (`/apps/<app>/api/<path>`) the form reads the record it edits from. The fields open with that record; submit PUTs it to `submitEndpoint` with `{id}` filled from the record, or POSTs a new one when the endpoint answered no record. A 403 shows the endpoint's message (else `refusedText`) and no form. |
| `recordPath` | String | `''` | Dot path of the record in the `loadEndpoint` answer (`policy`). Empty: the whole answer. An empty value means no record yet. |
| `createEndpoint` | String | `''` | Where a `loadEndpoint` form POSTs when it has no record yet. Empty: `submitEndpoint` without its `/{id}`. The answer becomes the record the form edits. |
| `refusedText` | String | `''` | What a refused `loadEndpoint` load says when the endpoint sent no message. |
| `register` | String | `''` | Register slug the form writes to (manifest `config.register`). With `schema`, an offline form queues for this register and schema, and a form without `submitEndpoint` or `submitHandler` posts to their object URL (`PUT` to the route's record in `mode: "edit"`). |
| `schema` | String | `''` | Schema slug the form writes to (manifest `config.schema`). See `register`. |
| `offline` | Boolean | `false` | An offline form (listed in the manifest's `offline.forms`; `CnPageRenderer` sets it). Without a connection, or when the send gets no answer at all, the visible-field payload is queued on the device, "Saved on this device. It will be sent when you are back online." is shown and `queued` is emitted with the queue id; file fields are disabled with "Files cannot be sent offline.". `CnAppRoot` sends the queue when the connection returns. See [Offline manifest](../integrations/offline-manifest.md). |
| `submitMethod` | String | `'POST'` | HTTP method for endpoint mode. Must be `POST | PUT | PATCH` |
| `mode` | String | `'public'` | `edit | create | public | action`. `public` shows the success banner and hides the form on submit. `action` posts to `submitEndpoint`, never writes a record, keeps the form open and shows the answer in the `result` panel |
| `result` | Object | `null` | Action mode only: how the endpoint's answer is shown, `{ type: 'fields'\|'table'\|'download', title?, path?, fields?, columns?, urlKey?, label? }`. See "Manifest example, action mode" |
| `submitLabel` | String | `'Submit'` | Submit button label (i18n key) |
| `smartPaste` | Object | `null` | Fill the form from pasted text: `{ enabled, fields, hint?, handler }`. See [Paste to fill](#paste-to-fill). |
| `successMessage` | String | `'Thank you!'` | Success banner copy (i18n key) |
| `initialValue` | Object | `{}` | Pre-filled form state. Used by `mode: "edit"` |
| `calculate` | Function | `null` | Host function `(fieldKey, answers) => Promise<value>` for fields declaring `calculate.inputs`. See [Live values](#live-values). |
| `unmetConditions` | Array | `[]` | Conditions the host reports as unmet, `[{ message }]`, shown above the submit button. |
| `blockSubmit` | Boolean | `false` | Disable submit while `unmetConditions` is not empty; the first message is the reason. |
| `onConflict` | String | `''` | `'confirm-override'`: a 409 answer shows the server's message with a "Send anyway" button that resends with the override flag. Empty: a 409 is an ordinary error. |
| `conflictOverrideKey` | String | `'override'` | The payload key set to `true` when the user resends after a conflict. |
| `title` | String | `''` | Page title forwarded to `CnPageHeader` |
| `description` | String | `''` | Page description forwarded to `CnPageHeader` |
| `translate` | Function | `null` | Optional translator applied to field labels and i18n keys |
| `customComponents` | Object | `null` | Explicit registry override. Takes precedence over injected `cnCustomComponents` |

`submitHandler` and `submitEndpoint` are mutually exclusive at the validator level. The component itself prefers `submitEndpoint` when both are set so a stale manifest doesn't crash.

## Manifest example — public survey (handler mode)

```json
{
  "id": "PublicSurvey",
  "route": "/public/survey/:token",
  "type": "form",
  "title": "Survey",
  "config": {
    "fields": [
      { "key": "name",    "label": "Your name",    "type": "string", "required": true },
      { "key": "rating",  "label": "Rating",       "type": "number" },
      { "key": "comment", "label": "Comments",     "type": "string", "widget": "textarea" }
    ],
    "submitHandler": "submitPublicSurvey",
    "mode": "public",
    "successMessage": "Thanks for your feedback!"
  }
}
```

…and in the consumer's `customComponents.js`:

```js
import { generateUrl } from '@nextcloud/router'

export default {
  submitPublicSurvey: async (formData, $route, $router) => {
    const url = generateUrl(`/apps/pipelinq/public/survey/${$route.params.token}`)
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ answers: formData }),
    })
    if (!response.ok) {
      throw new Error('Submit failed')
    }
  },
}
```

The handler receives `$route` + `$router` so it can read URL params and route away on success.

## Manifest example — endpoint mode

```json
{
  "id": "ContactRequest",
  "route": "/contact",
  "type": "form",
  "title": "Get in touch",
  "config": {
    "fields": [
      { "key": "email",   "label": "Email",       "type": "string" },
      { "key": "message", "label": "Your message", "type": "string", "widget": "textarea" }
    ],
    "submitEndpoint": "/api/contact",
    "submitMethod": "POST",
    "successMessage": "We'll be in touch soon."
  }
}
```

The page calls `axios.post('/api/contact', formData)` on submit. Use the `:param` substitution when the URL depends on the route — `submitEndpoint: '/api/customer/:id/feedback'` resolves `:id` from `$route.params.id` automatically.

## Manifest example, action mode

An action form calls an endpoint and shows what it answers. It writes no record and does not fall back to the object API: without `submitEndpoint` it throws.

```json
{
  "id": "ImportCheck",
  "route": "/import-check",
  "type": "form",
  "title": "Check an import file",
  "config": {
    "mode": "action",
    "fields": [
      { "key": "source", "label": "Source", "type": "string" }
    ],
    "submitEndpoint": "/api/imports/check",
    "result": {
      "type": "table",
      "title": "Findings",
      "path": "findings",
      "columns": ["row", { "key": "message", "label": "Problem" }]
    }
  }
}
```

`result.type` is one of:

- `fields`: a list of `fields` (keys or `{ key, label }`) read from the answer.
- `table`: the array at `path` as rows, with `columns` (keys or `{ key, label }`).
- `download`: a link to the address at `urlKey` (default `url`), labelled with `label`. Only an `http(s)://` or same-site `/` address becomes a link; anything else draws none.

`path` is a dot-path into the answer; without it the whole answer is used. A form with a `file` field that holds a picked file posts as multipart (the file as a file part, every other value as a text part); without one it posts JSON. A `400` or `422` answer with `findings[]` marks each finding on its field, as in the other modes. The form stays open after a result, so the user can change a value and run the action again.

When the endpoint answers `202`, the page reads the job's address from `jobUrl`, `job.url`, `url` or the `Location` header and draws its progress (`state`, `processed`, `total`) with `CnBulkJobProgress`, reading it again every two seconds. When the job's state is `completed`, `failed` or `cancelled`, the progress gives way to the result panel, which shows the job's `result` (or the whole job when it carries none). If a read of the job fails, the page stops reading and shows the error.

## Slots

| Slot | Scope | Purpose |
|------|-------|---------|
| `#header` | `{ title, description }` | Override the default `CnPageHeader` |
| `#actions` | none | Right-aligned actions area (the renderer wires `pages[].actionsComponent` here) |
| `#field-<key>` | `{ field, value, onInput, error }` | Replace the default input for a specific field. `error` (manifest-form-logic) is the current validation failure message, or `null` |
| `#submit` | `{ submitting, dirty, submit }` | Replace the submit button entirely (only rendered on the last step of a wizard, or always in a single-step form) |

## Events

| Event | Payload | When |
|-------|---------|------|
| `@input` | `{ key, value }` | A field changed |
| `@step` | `{ from, to }` | Wizard step navigation (Next/Back) — manifest-form-logic |
| `@submit` | the effective payload | Submit succeeded. Hidden-by-condition field keys are removed (see "Conditional fields") |
| `@error` | `error` | Submit failed (the component already displays the error message in the form's error block) |
| `@conflict` | `error` | The submit answered 409 and `onConflict: "confirm-override"` offers to resend |
| `@queued` | the queue operation id | An offline form saved its submission on the device instead of sending it (see `offline`) |

## Multi-step wizards

![CnFormPage with steps in the board look: the stepper on top, Cancel at the left and Next at the right under a hairline](/img/screenshots/cn-form-page-steps.png)

`config.steps[]` groups the flat `fields[]` array into ordered wizard steps. Steps hold ordered **key references**, not field objects — `config.fields[]` stays the single source of truth:

```jsonc
{
  "id": "IntakeWizard",
  "route": "/public/intake/:token",
  "type": "form",
  "config": {
    "fields": [
      { "key": "kind", "label": "Kind", "type": "enum", "enum": ["person", "company"] },
      { "key": "name", "label": "Name", "type": "string", "validation": { "required": true } },
      { "key": "kvk",  "label": "KvK",  "type": "string",
        "visibleWhen": { "field": "kind", "op": "eq", "value": "company" },
        "validation": { "required": true, "pattern": "^[0-9]{8}$" } }
    ],
    "steps": [
      { "id": "who",  "title": "Who are you?", "fields": ["kind", "name"] },
      { "id": "kvk",  "title": "Company details", "fields": ["kvk"] }
    ],
    "submitEndpoint": "/api/intake/:token"
  }
}
```

Rules (enforced by `validateManifestV2()` post-schema, since JSON Schema can't express them):

- `steps[].id` must be unique within the page.
- Every `steps[].fields[]` entry must reference a declared `fields[].key`.
- When `steps` is present, **every** declared field key must appear in **exactly one** step — a field in zero steps would silently never render; a field in two steps would double-render.

A field that carries `requiredWhen` (as `fieldsFromSchema` gives it from a property's `x-openregister-required-when`, see [CnFormDialog](cn-form-dialog.md#conditions-from-the-schema)) is marked required and checked as required while its condition holds. The condition uses the same predicate as `visibleWhen`.

Rendering: an accessible step indicator (`<nav aria-label="Form steps">` wrapping an `<ol>`, the current step's `<li>` carrying `aria-current="step"`), only the current step's fields, and a Back / Next / Submit footer. Back never validates; Next validates the current step's *visible* fields and blocks on failure; Submit (last step) validates every visible field across every step and, on failure, jumps to the earliest invalid step. A step whose fields are **all** hidden by `visibleWhen` conditions is skipped by Next/Back in both directions. The step indicator draws such a step muted, without the completed check, with a hidden "Skipped" for screen readers.

Absent `steps`, `CnFormPage` renders exactly as it did before this capability existed — one field column, one submit button.

## Consent, computed defaults and conflicts

Three field and page options cover forms that used to be hand-built.

- **Consent gate.** A boolean field with `gate: true` holds the submit while it is visible and not ticked. The held button's title is the field's `gateMessage`, else its label. A gate hidden by its `visibleWhen` holds nothing.
- **Computed default.** A field with `defaultFrom` (an endpoint; `:param` segments come from the route) starts with the value that endpoint returns: the body's `value` key when it has one, else the whole body. A field that already has a value is left alone, and a failed request leaves it empty.
- **Conflict override.** With `onConflict: "confirm-override"`, a 409 answer shows the server's message and a "Send anyway" button. It resends the same payload with `override: true` (rename the key with `conflictOverrideKey`).

```json
{
  "id": "export-destination-new",
  "type": "form",
  "config": {
    "submitEndpoint": "/apps/pipelinq/api/export-destinations",
    "onConflict": "confirm-override",
    "fields": [
      { "key": "name", "type": "string", "label": "Name" },
      { "key": "number", "type": "string", "label": "Number", "defaultFrom": "/apps/pipelinq/api/export-destinations/next-number" },
      { "key": "consent", "type": "boolean", "label": "I may send these records to this destination", "gate": true }
    ]
  }
}
```

## Options from another collection

A field with `optionsFrom` is drawn as a select over the records of another schema (`{ "register": "crm", "schema": "client" }`) or an endpoint (`{ "url": "/apps/myapp/api/clients" }`). The select filters as the user types, over up to 500 records. A field of `type: "array"` becomes a multiple select. A source that names `@answer.<key>` in its `params` or `filter` is read again when that answer changes. A source that fails or gives nothing leaves the field as declared.

```json
{ "key": "contact", "type": "string", "label": "Contact", "optionsFrom": { "url": "/apps/myapp/api/contacts", "params": { "client": "@answer.client" } } }
```

## Conditional fields

`fields[].visibleWhen` reuses the library's shared `visibleWhen` predicate (`{ endpoint? | source? | field, op?, value }`, `op` one of `eq | neq | gt | gte | lt | lte`, default `eq`) — the same shape manifest actions, the banner widget, and `rowClassRules` already use. No new grammar.

- **LOCAL mode** (neither `endpoint` nor `source` set) — `field` dot-paths into the **live form data**, so a condition can reference another field's current value (`{ "field": "kind", "op": "eq", "value": "company" }`). Evaluated **synchronously** on every keystroke, in field **declaration order**: a field hidden by its own condition reads as `undefined` for every LATER field's condition, so hiding one field can cascade and hide another. Author fields in the order they're referenced.
- **`endpoint` / `source` modes** keep their existing async, fail-safe semantics (`GET` a JSON endpoint, or query an OpenRegister `{ register, schema, filter? }` source) — resolved **once at mount** and cached; they do **not** re-evaluate on keystrokes. Any fetch error hides the field (fail-safe), matching the banner widget's documented behaviour. On a public-mode page these fetch with the requester's (anonymous) auth, so prefer LOCAL conditions on public forms unless the endpoint is meant to be publicly readable.

The first dot-segment of a LOCAL `field` must match a declared field key — a typo (`"filed"`/wrong key) fails at `validateManifestV2()` time rather than silently evaluating `undefined` forever.

**Hidden fields are excluded from validation and from the dispatched payload** (their draft value is retained in component state, so toggling the condition back restores what the user typed). This is deliberate: a `required` rule on an invisible field can never soft-lock the form, and the backend never receives a stale, retracted answer.

## Validation

`fields[].validation` is a closed shape: `{ required?, min?, max?, pattern?, message? }` (`additionalProperties: false` — a typo'd rule key fails validation instead of being silently ignored).

| `field.type` | `required` passes when | `min` / `max` bound | `pattern` |
|---|---|---|---|
| `string`, `password` | non-empty after trim | string **length** | tested against the value |
| `number` | value is a finite number | numeric **value** | not applicable |
| `boolean` | value is `true` (consent checkboxes) | not applicable | not applicable |
| `enum` | a value is selected | not applicable | not applicable |
| `json` | value is non-null | not applicable | not applicable |
| `file` | a file is present | not applicable | not applicable |

`message` (i18n-able, resolved through the same `translate` prop as `field.label`) replaces the built-in default message for whichever rule fails. Built-in defaults are English msgids translated via `t('nextcloud-vue', …)`.

Cross-shape rules the JSON Schema can't express are checked post-schema by `validateManifestV2()`: `min <= max` when both are set, `pattern` must compile, and type-inapplicable rules are errors (`pattern` only on `string`/`password`; `min`/`max` only on `string`/`password`/`number`).

Errors render through the pure `validateFieldValue(field, value, translate)` helper (`src/utils/formValidation.js`) on Next / Submit; editing a field clears its error immediately. For `NcTextField`/`NcTextArea`-family widgets the error surfaces via the native `error` + `helperText` props; for widgets without native error support (`boolean`, `enum`, `json`, `file`, the native-`<textarea>` fallback, and `#field-<key>` slot overrides) `CnFormPage` renders an adjacent `role="alert"` element wired to the input via `aria-describedby`.

**A caveat**: a `validation.pattern` beginning with a literal `@` (e.g. `"@[a-z]+"`) trips the manifest's sentinel-token guard, which walks every string leaf under `pages[].config`. Regex authors anchor with `^` anyway (`"^@[a-z]+$"` starts with `^`, not `@`), so this is theoretical in practice.

## Field types

The renderer delegates to `cnRenderFormField` from `@conduction/nextcloud-vue/composables`. Supported `field.type` values:

| `field.type` | Widget | Notes |
|--------------|--------|-------|
| `boolean` | `NcCheckboxRadioSwitch` | |
| `number` | `NcTextField` (type=number) | Empty string → `null`; otherwise coerced to `Number` |
| `string` | `NcTextField` | Default. Add `widget: "textarea"` to render a multi-line input |
| `password` | `NcTextField` (type=password) | |
| `enum` | `NcSelect` | Options from `field.enum` (preferred) or `field.options` |
| `json` | `CnJsonViewer` | Read-only display in this revision |
| `file` | `CnFileField` | The value is the picked file as a `data:` URL. Form pages only. See "File fields" |
| `lines` | `CnFormLinesField` | Rows of the field's own `fields`; the value is an array of objects. Form pages only. See "Line items" |
| `widget` | the registered `component` | A component the app registered, fed the live answers. Form pages only. See "Registered widgets" |

Unknown `field.type` values fall back to `NcTextField` and emit a one-shot `console.warn` so the manifest typo surfaces during development.

## File fields

A `file` field lets the person filling in the form attach one file.

```json
{ "key": "report", "label": "Advice report", "type": "file", "accept": ".pdf,.docx", "maxSize": 10485760 }
```

The field reads the file in the browser and holds its content as a `data:` URL. That string travels in the payload like any other value. Nothing is uploaded when the file is picked, so a cancelled form writes nothing.

The field never holds a path or a URL. It cannot choose where the file ends up: the receiver of the payload does. Point `submitEndpoint` at an OpenRegister object whose schema has a property of `type: "file"`, and OpenRegister stores the content in that object's own folder, under a name it generates itself. It checks the property's allowed types and size limit first, and refuses executable content. A `submitHandler` receives the same `data:` URL and decides for itself.

- `accept` narrows the picker, in HTML `accept` syntax: `.pdf`, `application/pdf`, `image/*`. The field checks it again after the pick, because the picker's filter can be switched off.
- `maxSize` is the largest file the field reads, in bytes. It defaults to 1 MB, the library's cap for a file carried inline. Raise it when the form expects scanned documents.
- Both checks help the person filling in the form. The server still decides what it accepts.
- A value that is not a `data:` URL, such as a file the object already holds in `mode: "edit"`, shows by its title and is sent back untouched until the user replaces or removes it. Remove file sets the value to `null`.

`type: "file"` is rejected on `type: "settings"` pages: those save to app config, which has no place for file content.

## Live values

A form can fill in what it can work out. All of it is additive: a field without these keys behaves as before.

**`assign`.** A field lists `{ when, value }` rules. When an answer a rule reads changes, the first rule whose `when` holds (the same local condition `visibleWhen` takes) sets the field. `value` is a literal, `@answer.<field>` (another answer) or a sentinel token. Once the person edits the field by hand its rules stop until the form is reset (a new `initialValue`). A rule never reads its own output, so it cannot loop. The field says "Filled in from Country" so a screen reader learns why it changed.

```json
{ "key": "currency", "label": "Currency", "type": "string",
  "assign": [
    { "when": { "field": "country", "op": "eq", "value": "NL" }, "value": "EUR" },
    { "when": { "field": "country", "op": "eq", "value": "US" }, "value": "USD" }
  ] }
```

**Token defaults.** `default` accepts `@me`, `@me.displayName`, `@me.email`, `@today`, `@now` and `@object.<field>` (from `initialValue`), resolved once when the form opens. The e-mail comes from the user's profile and arrives a moment after open. A value in `initialValue` always wins, so an edit form never overwrites stored data.

```json
{ "key": "email", "label": "E-mail", "type": "string", "default": "@me.email" }
```

**`calculate`.** A field with `calculate.inputs` is the host's to compute. When one of those answers changes, `CnFormPage` calls the `calculate` prop after 400 ms of quiet and writes the result into the field, which renders read-only. A rejection keeps the last value and shows "Could not calculate". The library has no formula language: what `calculate` does (for buildiq, its rule engine in preview mode) belongs to the host.

```json
{ "key": "fee", "label": "Fee", "type": "string", "calculate": { "inputs": ["size", "type"] } }
```

**Unmet conditions.** `unmetConditions` lists what the host says is not yet satisfied, above the submit button. With `blockSubmit`, submit is disabled while the list is not empty and its title is the first message. The host decides what is unmet; the page only shows it.

## Paste to fill

A signed-in user can fill a form from pasted text, for example an email signature. The maker declares it in the page config:

```json
"smartPaste": { "enabled": true, "fields": ["naam", "adres", "telefoon"], "hint": "Paste the customer's email.", "handler": "fillCustomer" }
```

`handler` names an entry in the `customComponents` registry: a function `(text, fields) => Promise<{ values }>`, or `{ fill, available }` where `available()` resolves true when the service can be used. `fields` holds the allowed fields only, each as `{ key, label, type, options }` (`options` lists an enum's allowed values). No value already in the form is ever passed, and the form does not store the pasted text. The library calls no model; whatever the handler calls is governed where it lives.

The "Paste to fill" button shows only when `enabled` is true, `mode` is not `public`, the handler resolves and `available()` (when given) resolves true; a missing, throwing or unavailable handler hides it and warns once. In the dialog the user pastes the text and clicks Fill. Returned values land only in allowed, visible fields that are empty (or in all allowed visible fields when the user ticks "Replace what I typed"), and only when the value fits the field's type (`string`, `number`, `boolean`, `enum`; other types are never filled) and passes the field's `validation`. A skipped proposal is counted in the notice ("3 fields filled, 1 skipped"). Each filled field carries a "Suggested" tag with an Accept button; editing the field, Accept or Accept all clears it. Nothing is submitted automatically. The validator rejects an undeclared field key, `enabled` without a `handler`, and `enabled` on a public form.

## Board look

With the board look the page draws the board field anatomy and, on a failed submit or Next, an error summary at the top: a heading ("There are 2 errors"), one sentence and a link per error that moves focus to its control. The summary takes focus. Without the board look the page keeps its single error line.

| Prop | Default | What it does |
| --- | --- | --- |
| `optionalLabel` | `optional` | The word in "(optional)". Required fields carry no mark. |
| `optionalNoticeLabel` | A field without (optional) must be filled in. | Shown once above the first field of a `mode: "public"` form that has a required field. |
| `showOptionalNotice` | `true` | Set `false` to hide the sentence. |
| `cancelRoute` | empty | Where the footer's Cancel goes. A `cancel` listener also shows Cancel. |

A form with `steps` draws the board stepper, and the form sits in a white card (1px border, radius 12, padding 24) that ends in a hairline footer: Cancel or Previous on the left, Next (with a chevron) or the submit button on the right.

Field sizes are tokens: `--cn-field-label-size` (14px), `--cn-field-height` (40px), `--cn-field-text-size` (15px), `--cn-field-hint-size` (13px) and `--cn-field-error-border` (2px). Portaliq's citizen theme sets the larger values (17px text, 48px inputs, 19px labels, 3px error borders).

## Why `type: "form"` is its own page type

The settings page (`type: "settings"`) is admin-facing config persistence — it assumes `IAppConfig` is the destination and groups fields into sections. Forms have a different audience (end users), a different destination (consumer-defined endpoint or handler), and a flat shape (no sections). Sharing the field renderer keeps the duplication low without wedging end-user form rendering into a settings-shaped component.

For form-builder authoring UIs (drag-drop question ordering, per-field validation panels, branching logic) keep using `type: "custom"` — the manifest's declarative shape doesn't fit a builder UI.

## Device fields

Four field types ask the device for something, and only when the person acts:

| `type` | Renders | Value |
|--------|---------|-------|
| `signature` | `CnSignatureCapture`; `allowDrawn` (default true) and `allowTyped` (default false) | a drawn signature as a PNG `data:` URL (or the typed name), for a `file` property |
| `audio` | [`CnAudioCapture`](./cn-audio-capture.md); `maxSeconds` (default 60) | the clip as a `data:` URL, for a `file` property |
| `scan` | [`CnScanField`](./cn-scan-field.md); `formats` (`qr`, `code128`, `ean13`) | the code, typed or scanned |
| `user`, `group` | a searchable picker of Nextcloud users or groups (searches as you type); `multiple: true` picks more than one | the picked id, or a list of ids with `multiple` |
| `location` | `CnGeoCaptureField`; `latField`, `lngField`, optional `accuracyField`, `auto` | the latitude and longitude written into `latField` and `lngField` (and the accuracy into `accuracyField`); without them the place `{ lat, lng, accuracy, at }` under the field's own key |

```json
{ "key": "position", "label": "Where", "type": "location", "latField": "latitude", "lngField": "longitude" }
```

A required `location` field with `latField` and `lngField` is filled once both hold a number.

## A list of objects

A field of `type: "array"` whose `items` is an object schema, or any field with `widget: "sub-objects"`, is a table of rows, each added or edited in a dialog over the row schema (CnSubObjectsField). The value is an array of objects under the field's key, which is what a journey's repeating write names (`forEach`). `maxItems` caps the rows: at the limit Add and Duplicate are disabled and a line says so. `addLabel` and `itemLabel` name the button and a row. `validation.required` asks for at least one row.

```json
{ "key": "products", "label": "Products", "type": "array", "widget": "sub-objects", "maxItems": 10, "addLabel": "Add product",
  "items": { "type": "object", "properties": { "product": { "type": "string", "title": "Product", "enum": ["parking", "waste"] }, "count": { "type": "integer", "title": "Count" } } } }
```

## Line items

A field of `type: "lines"` repeats its own sub-fields as rows, edited in place on the form: a signer chain, the lines of an order. Use it when every row is short enough to fill in on one line; use a list of objects (above) when a row needs a dialog of its own.

```json
{ "key": "signers", "label": "Signers", "type": "lines", "minItems": 1, "maxItems": 5, "addLabel": "Add signer",
  "fields": [
    { "key": "name", "label": "Name", "type": "string", "validation": { "required": true } },
    { "key": "email", "label": "Email", "type": "string" }
  ] }
```

- `fields` are the sub-fields of one row, in the same shape as a form field (`key`, `label`, `type`, `validation`). The schema refuses a `lines` field without them.
- The form opens with `minItems` empty rows (default 1). Each row has a Remove button, disabled while `minItems` rows are left. Add sits below the rows and is disabled once `maxItems` rows are shown. `addLabel` names it (default "Add row"). Keep `minItems` at or below `maxItems`: nothing checks it, and a form that opens with more rows than `maxItems` cannot add any.
- The value is an array of objects, one per row, keyed by sub-field key, in the order shown. That array is what submit sends.
- Each row's sub-fields are validated like top-level fields. A failing cell blocks Next and submit, shows its error on that row, and the field names the first failing row ("Row 2: Name is required.").
- An initial value or a loaded record that holds the array fills one row per entry.

### Rows from a source (`rowsFrom`)

A `lines` field can fill its rows from an endpoint or an OpenRegister schema when another answer changes, such as the lines of the purchase orders the user picked:

```json
{ "key": "poIds", "label": "Purchase orders", "type": "array", "optionsFrom": { "register": "procurement", "schema": "purchaseOrder" } },
{ "key": "lines", "label": "Received", "type": "lines",
  "rowsFrom": { "register": "procurement", "schema": "purchaseOrderLine", "filter": { "poId": "@answer.poIds" },
                "map": { "item": "description", "ordered": "quantity" } },
  "fields": [
    { "key": "item", "label": "Item", "type": "string" },
    { "key": "ordered", "label": "Ordered", "type": "number" },
    { "key": "received", "label": "Received", "type": "number", "validation": { "required": true } }
  ] }
```

- One row per source record. `map` names the sub-fields to fill and the dot-path of the record each comes from; the other sub-fields stay empty for the user.
- A source names `@answer.<key>` in its `params` or `filter`, and is read again when that answer changes. A list-valued answer (a multiple select) reads the source once per value and joins the rows.
- A row the user edited keeps its values while its record is still loaded. Rows of records no longer loaded go, rows of new records are added, and rows the user added by hand stay. Rows are recognised by the record's `id`, which is not sent on submit.
- A source that fails or answers nothing leaves the user's own rows (or the `minItems` empty rows) and the form usable.



## Registered widgets

A field of `type: "widget"` mounts a component the app registered in its custom-components registry, named by `component`. Use it for the one app-specific control a form needs, such as a field placement editor on the chosen document, so the page itself stays `type: "form"`.

```json
{ "key": "placements", "label": "Fields on the document", "type": "widget", "component": "FieldPlacementField" },
{ "key": "bulk", "type": "widget", "component": "BulkSendButton", "payload": false }
```

- The component receives `value` (also as `modelValue`), `answers` (the form's live answers), `field` and `disabled` (true while the form submits). Emitting `update:modelValue` or `input` sets the field's value.
- The value is sent under the field's key, and `visibleWhen` and `validation.required` apply to it like to any field. `payload: false` leaves the key out of what submit sends, for a widget that only acts on the answers (a button that opens a dialog with them).
- A registry entry may be the component itself or an object carrying it under `component`. An unknown name renders nothing and warns once in the console; the rest of the form works.
- The schema refuses a widget field without `component`.

## Editing a record kept behind an app endpoint

A settings record that an app keeps behind its own controller (one per organisation, say) is edited with `loadEndpoint`:

```json
{
  "type": "form",
  "config": {
    "fields": [{ "key": "enabled", "type": "boolean" }],
    "loadEndpoint": "/apps/hermiq/api/guardrail-policies/effective",
    "recordPath": "policy",
    "submitEndpoint": "/apps/hermiq/api/guardrail-policies/{id}",
    "createEndpoint": "/apps/hermiq/api/guardrail-policies",
    "refusedText": "Only organisation admins edit the guardrail policy."
  }
}
```

The validator refuses a `loadEndpoint` without a `submitEndpoint`.

## Choices read from an app endpoint

An `enum` field can read its options from an app endpoint instead of a fixed `enum` list, for choices that depend on the signed-in user:

```json
{
  "key": "organisation",
  "label": "Organisation",
  "type": "enum",
  "optionsEndpoint": "/apps/hermiq/api/guardrail-policies/organisations",
  "optionsPath": "organisations",
  "optionValue": "id",
  "optionLabel": "label"
}
```

The page reads each `optionsEndpoint` once when it opens. Every entry of the list at `optionsPath` (the whole answer when it is empty) becomes one option: it shows the entry's `optionLabel` key (default `label`, else the value) and submits its `optionValue` key (default `value`). Entries without a value are left out.

When the endpoint fails or answers an empty list, the field has no options and says "There is nothing to choose from." under it. The rest of the form still renders.

The validator requires `optionsEndpoint` to be an `/apps/` path and the four keys to be strings.
