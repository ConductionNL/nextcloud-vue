---
sidebar_position: 18
---

import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnFormDialog.md'

# CnFormDialog

Schema-driven create/edit form dialog. Auto-generates form fields from a schema, supports multiple widget types, and follows the two-phase confirm/result pattern.

## Try it

<Playground component="CnFormDialog" />

**Wraps**: NcDialog, NcButton, NcTextField, NcSelect, NcCheckboxRadioSwitch

![CnFormDialog showing the New client form with name, email, phone, and other fields](/img/screenshots/cn-form-dialog.png)

![CnFormDialog showing the New client form with name, email, phone, and other fields](/img/screenshots/cn-form-dialog.png)

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `schema` | Object | `null` | Schema for auto-generating fields |
| `item` | Object | `null` | For edit mode (null = create) |
| `register` | String | `''` | Register slug used to resolve OpenRegister object references (`$ref`). A schema property that is an object reference renders as a searchable dropdown of the referenced objects (label = human name, value = UUID). See [Object references](#object-references-ref). When empty, reference fields fall back to a plain text input. |
| `dialogTitle` | String | `''` | Defaults to "Create/Edit \{schema.title\}" |
| `fields` | Array | `null` | Manual field definitions (overrides schema) |
| `initialData` | Object | `{}` | Seed values for CREATE mode, keyed by field. Merged over the schema defaults when opening a new-item form. Use it to pre-link a child to its parent when adding from a detail page (e.g. `{ lead: '<uuid>' }`). |
| `lockedFields` | Array | `[]` | Field keys rendered read-only (disabled) and immutable — typically the parent reference seeded via `initialData` so the user can't repoint a child away from the record it was created under. |
| `footnote` | String | `''` | A short note the form closes on, drawn under its fields with an information icon. Empty shows none. |
| `excludeFields` | Array | `[]` | Fields to hide |
| `includeFields` | Array | `null` | Fields to show (whitelist) |
| `fieldOverrides` | Object | `{}` | Per-field overrides (see [Field Overrides](#field-overrides)) |
| `requiredFields` | Array | `[]` | Extra required field keys from the host, merged with the schema's `required` for marking and checking (see [Conditions from the schema](#conditions-from-the-schema)) |
| `layoutFrom` | Object | `null` | `{ key, handler }`: a layout served for the value the `key` field holds, laid over `fieldOverrides` (see [A served layout](#a-served-layout-layoutfrom)) |
| `draftFrom` | Object | `null` | `{ key, handler }`: on a create form, a draft kept elsewhere for the value the `key` field holds, offered with Restore and Discard (see [A served draft](#a-served-draft-draftfrom)) |
| `preloadedDefinitions` | Object | `{}` | Definition records the caller already read, per driving field: `{ caseType: { value: '<uuid>', records: [...] } }`. While the field holds that `value` the form uses the records instead of reading them again; any other value is read as usual. See [Fields the data decides](#fields-the-data-decides). |
| `nameField` | String | `'title'` | |
| `size` | String | `'normal'` | Dialog size |
| `columns` | Number | `1` | How many columns the auto-generated fields flow into. `2` pairs them up; textareas, JSON and code editors still span the full width, and the layout collapses to one column below 700px. Pair it with `size="large"`. |
| `dynamicLoadingLabel` (`dynamic-loading-label`) | String | `'Loading the fields this choice adds.'` | Text shown while the fields a chosen value brings with it are being fetched. See [Fields the data decides](#fields-the-data-decides). |
| `successText` | String | `''` | |
| `cancelLabel` | String | | |
| `closeLabel` | String | | |
| `confirmLabel` | String | | |
| `confirmIcon` | String | `''` | MDI icon name on the Confirm button (`SwapHorizontal`, `Archive`, `Send`, `Gavel`). Empty shows Plus when creating, else a save icon. |
| `feedback` | Boolean | `true` | Report the write with a toast: "Saved \{title\}" (the object's name, else the schema's title) after a successful save, the server's message after a failed one. `false` suppresses the toasts and changes nothing else. |
| `confirmDisabled` | Boolean | `false` | Keep the Confirm button disabled regardless of the form state, for a host that knows the form cannot be completed (used by `CnTaskFormDialog` when a required declared field is broken). |
| `noClose` (`no-close`) | Boolean | `false` | Leave the dialog only through its buttons: no header close button, and Escape or a backdrop click does nothing. For a host moving off an `NcDialog` that had `no-close`. Off, the dialog blocks closing only while it saves. |
| `cancelIcon` (`cancel-icon`) | String | `''` | MDI icon name on the Cancel / Close button (`Cancel`). Empty draws no icon. |
| `referenceContext` (`reference-context`) | Object \| null | `null` | Object context `{ register, schema, objectId }` forwarded to the integration single-entity widget rendered for fields that declare a `referenceType` (AD-18). Optional. |
| `recoverDraft` (`recover-draft`) | Boolean | `true` | Keep what the user typed and offer it back when this form reopens. Local only: nothing reaches the server until they save. On by default, because it changes nothing they did not type and the case it solves is a closed tab. |
| `allowDraft` (`allow-draft`) | Boolean | `false` | Offer a "Save draft" button that stores the record with a draft marker instead of validating it. Inert unless the schema declares `draftField`: a button writing a property the schema does not declare would have OpenRegister drop it in silence, and the record would come back looking published. |
| `draftField` (`draft-field`) | String | `'isDraft'` | The boolean property that marks a record as a draft. |
| `draftAppId` (`draft-app-id`) | String | `''` | The app the draft belongs to. Part of the key the recovered draft is stored under. |
| `draftUserId` (`draft-user-id`) | String | `''` | Who is typing. Also part of the draft key, and that matters: a shared browser profile at a service desk is ordinary in a municipality, and a draft keyed without the user hands the next person at the counter what the last one typed. A host that passes nothing gets the signed-in Nextcloud user, and `anonymous` only when nobody is signed in. A draft stored under `anonymous` is removed once somebody is signed in. |

When `allowDraft` is on and the schema declares `draftField`, a stored draft record (its marker set) opens with "(draft)" in the title and a **Publish** button in place of Save. Publish runs the full validation and sends the record with the marker cleared; **Save draft** stays available and skips validation. The footer indicator reads **Saving** while a local write is pending and **Saved just now** (or a relative time) once it lands, in an `aria-live="polite"` region.

## Widget Types

| Widget | Used For |
|--------|----------|
| `text` | Short strings |
| `email` | Email addresses |
| `url` | URLs |
| `number` | Numeric input |
| `textarea` | Long text |
| `lines` | A list of strings, one per line; lines are trimmed and empty ones dropped |
| `select` | Single choice from options (static or async) |
| `multiselect` | Multiple choices (static or async) |
| `user` | Single Nextcloud user (`referenceType: 'nextcloud-user'` / `format: 'user'`) — a searchable dropdown of real users rendered by the shared select branch as NC's native `:user-select` picker (stores the UID string). See [Nextcloud user references](#nextcloud-user-references-referencetype-nextcloud-user) |
| `user-multiselect` | Multiple Nextcloud users — searchable multi-select (stores an array of UIDs) |
| `group` | Single Nextcloud group (`format: 'nc-group'` / `referenceType: 'nextcloud-group'`): a searchable dropdown of groups that stores the group id |
| `group-multiselect` | Several Nextcloud groups: a searchable multi-select that stores an array of group ids |
| `language` | `format: 'language'`: a searchable list of languages, labelled in the user's language, that stores the language code |
| `timezone` | `format: 'timezone'`: a searchable list of IANA time zones that stores the id |
| `tags` | Tag input (with optional async suggestions) |
| `checkbox` | Boolean toggle |
| `switch` | Toggle over a 2-value `enum` (off → first value, on → last value) |
| `date` | Date picker |
| `datetime` | Date-time picker |
| `json` | JSON editor (CnJsonViewer). formData holds the parsed value; invalid JSON blocks confirm |
| `party` | One search field over people, organisations and contacts ([CnPartyPicker](cn-party-picker.md)) over `field.sources`, with the label above the field. formData holds the chosen row's id only. `field.testid` lands on the picker With `choiceKey`, formData also holds the whole choice (`{ source, id, label, secondary, row }`, or null) under that key, for a create override that stores more than the id; the override takes it out before saving. |
| `resource` | An object pick ([CnResourceSelect](cn-resource-select.md)) over `field.resource: { register, schema, labelField?, scope?, failedText? }`. A `scope.value` token such as `@object.caseType` is read from the page's object (by id when it is a relation); an unreadable token offers every row. `failedText` goes through the app's translate. Nothing is created from the search term |
| `code` | Freeform code editor (CnJsonViewer). formData holds the raw string; syntax highlighting via `field.language` |
| `icon` | Icon picker ([CnIconPicker](cn-icon-picker.md)). Forwards `field.iconSources` → `sources` (default `['mdi']`), plus `field.catalogues` / `field.searchable` (default on) / `field.allowCustomSvg`. formData holds the selected icon value |
| `conditionGroup` | A group tree of conditions ([CnConditionGroupEditor](cn-condition-group-editor.md)) over `field.conditionGroup`. formData holds the tree; an unfinished condition or an empty inner group blocks confirm. See [Condition groups](#widget-conditiongroup) |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `confirm` | `formData`, `dynamic` | Form confirmed. `formData` holds the object's own fields and includes `id` when editing. `dynamic` carries `{ answers, declarations }` when the schema declares [`x-openregister-extends-form`](#fields-the-data-decides), and is `null` otherwise. |
| `close` | — | Dialog closed |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `#form` | fields, formData, errors, updateField | Full form override |
| `#field-\{key\}` | field, value, error, updateField | Per-field override |
| `#field-\{key\}-option` | *option object properties* | Custom dropdown option rendering for a select/multiselect/tags field |
| `#field-\{key\}-selected-option` | *option object properties* | Custom selected option display for a select/multiselect/tags field |
| `#field-\{key\}-hint` | field, value, formData | Content under one field, such as a hint that follows its value. Wins over the field's `hintWidget` |
| `#before-fields` | — | Content before fields |
| `#after-fields` | — | Content after fields |

The `#field-{key}-option` and `#field-{key}-selected-option` slots receive all properties of the option object as scope. They are forwarded directly to NcSelect's `#option` and `#selected-option` slots. When not provided, NcSelect uses its default label-based rendering.

## Public Methods

| Method | Description |
|--------|-------------|
| `validate()` | Client-side validation (returns boolean) |
| `setResult(result)` | Set the terminal operation result (`{ success?, error? }`). Switches to the result phase, replacing the form. |
| `setValidationErrors(fieldErrors, message?)` | Show server validation errors **without leaving the form phase** so the user can fix the data. `fieldErrors` maps field key → message, or is OpenRegister's 422 `errors` array (`[{ property, keyword, message }]`), each entry shown under the field its `property` names (a dot path lands under its first segment); the optional `message` is shown as a form-level error note above the fields. Use this for 400/422 responses instead of `setResult({ error })`. |

## Field Definition

When using the `fields` prop (manual field definitions), each field object supports:

| Property | Type | Description |
|----------|------|-------------|
| `key` | String | **Required.** Form data key and slot name suffix |
| `label` | String | **Required.** Display label |
| `widget` | String | **Required.** Widget type (see table above) |
| `required` | Boolean | Marks field as required |
| `readOnly` | Boolean | Disables the field |
| `description` | String | Helper text shown below the field |
| `default` | * | Default value for create mode |
| `enum` | Array \| Function | Options for `select` widget. Static array or async function (see below) |
| `items` | Object | For `multiselect`: `{ enum: [...] }` or `{ enum: asyncFn }` |
| `debounce` | Number | Debounce delay in ms for async enum search (default: 300) |
| `validation` | Object | `{ minLength, maxLength, minimum, maximum, pattern, patternMessage }`; `patternMessage` replaces "Invalid format." for a value that does not match `pattern`, translated through the host app ("Invalid email format"). Set it through `fieldOverrides[key].validation`. |
| `language` | String | For `code`: `'json' \| 'xml' \| 'html' \| 'text' \| 'auto'` (default `'auto'`) |

## JSON and code fields

For structured-data editing, use `widget: 'json'`; for freeform highlighted code, use `widget: 'code'`. Both render a [`CnJsonViewer`](cn-json-viewer.md) inline.

### `widget: 'json'`

Use when the schema property holds a structured value (object, array, primitive, or `null`). `fieldsFromSchema` skips `type: 'object'` by default — setting an explicit `widget` opts the property back in, so object-shaped values flow through.

```js
// schema
{
  title: 'Consumer',
  required: ['name'],
  properties: {
    name: { type: 'string', title: 'Name', required: true },
    authorizationConfiguration: {
      type: 'object',
      widget: 'json',
      title: 'Authorization configuration',
    },
  },
}
```

The editor shows pretty-printed JSON. On every keystroke the content is parsed: on success `formData.authorizationConfiguration` updates to the parsed value; on failure the previous value is preserved, an inline error appears, and the Confirm button is disabled until the JSON is valid. An empty editor resolves to `null`.

### `widget: 'code'`

Stores the raw string as-is — no parse, no validation.

```js
{
  type: 'string',
  widget: 'code',
  title: 'Template',
  language: 'html',
}
```

`language` may be `'json'`, `'xml'`, `'html'`, `'text'`, or `'auto'` (default `'auto'` — CnJsonViewer sniffs the content).

### `widget: 'conditionGroup'`

Edits a rule tree (`{ type: 'AND'|'OR', children: [...] }`) with
[CnConditionGroupEditor](cn-condition-group-editor.md). The field's
`conditionGroup` config forwards to the editor; give it through a field
override, since `fields` and `operators` usually come from the app:

```js
fieldOverrides: {
  rules: {
    widget: 'conditionGroup',
    required: true,
    conditionGroup: {
      fields: (values) => fieldOptionsFor(values.entityType), // or a plain array
      operators: OPERATORS_BY_TYPE, // map by field type, or (field) => [...]
      maxDepth: 1, // Add group on the root only (default)
      valuelessOperators: ['isEmpty'], // operators that take no value
      errors: {}, // messages by node path
      emptyText: '',
    },
  },
}
```

`fields` as a function receives the form's values, so the offered fields can
follow another field (the audience of a segment). In a manifest, where no function can be
written, `fields` and `operators` may name a function registered on CnAppRoot
(`registry` or `customComponents`): `"fields": "segmentConditionFields"` calls
it with the form's values, `"operators": "segmentConditionOperators"` is
passed to the editor as its operator function.

A stored bare condition, or a list of conditions, opens as one AND group. Save
stays disabled while the tree is empty (for a `required` field) or holds an
unfinished condition or an empty inner group; the footer then reads
"Complete every condition, or remove it.".

Two keys on other fields go with it:

| Key | What it does |
|-----|--------------|
| `readOnlyOnEdit: true` | The field can be set on create only; editing an existing object shows it read-only (a segment's audience). |
| `clearsOnChange: ['rules']` | Changing this field empties those fields: a condition group back to an empty AND group, any other field to its default or null (a new audience offers other fields, so the rules start over). | An empty root is no value
(`required` then refuses it); a condition without a field, an operator or a
value, or an inner group without conditions, blocks confirm with
"Complete every condition, or remove it."

## Async Select

Select, multiselect, and tags fields support **async options** by setting `enum` (or `items.enum`) to an async function instead of a static array:

```js
{
  key: 'organisation',
  widget: 'select',
  label: 'Organisation',
  required: true,
  description: 'Type to search for organisations',
  enum: async (query) => {
    const results = await orgStore.search(query, 20, 0)
    return results.map(org => ({
      label: org.name,
      id: org.uuid,
      description: org.description,
      users: org.users,
    }))
  },
  debounce: 500,
}
```

**Behavior:**

- The function receives the search query string and must return an array of option objects
- Each option must have a `label` property (used by NcSelect for default display)
- Options are loaded on mount (called with `''`) and on each search input (debounced)
- Per-field loading state is shown via NcSelect's loading indicator
- `filterable` is automatically set to `false` for async fields (server-side filtering)
- Async selects store the **full option object** in `formData` (not just an ID)

**Static enums are unchanged** — arrays work exactly as before, storing just the ID value.

## Options from a source (`optionsFrom`)

### Starting from a template

With `templateSource: { register, schema }` a create form reads OpenRegister's record templates of that register and schema (`GET /apps/openregister/api/record-templates`) and offers them in a "Start from a template" picker above the fields. Picking one fills the form from its `values`. A value whose field the form no longer has, or whose type no longer matches the property, is left out, and a line under the picker names them. A field the person already changed keeps what they typed. The record is then saved like any other, so validation and rights apply once. An edit form offers no templates. On a manifest index page, `config.recordTemplates: true` switches it on. A template value can be a date relative to the day it is picked: `@today`, `@today+3d` (calendar days) or `@today+2wd` (working days, Monday to Friday). On a `date` or `date-time` field it becomes that date, the time of day kept; on any other field it is left out and named. A schema property marked `x-openregister-record-template: true` (normally also `visible: false`) receives the picked template's id, so the saved record says which template it started from; clearing the picker sets it to `null`.

A select whose allowed values depend on another field follows the property's `x-openregister-dependent-values` table, the one OpenRegister enforces on save: `{ "controlledBy": "licentietype", "allowed": { "Open source": ["EUPL-1.2", "MIT"], "Closed source": [] } }`. The field offers only the row of the controlling field's value (nothing for an empty row), and every value while the controlling value is not in the table. When the controlling field changes, a value the new row does not allow is cleared; on an array field (the table on `items`) only those entries are dropped.

A select can read its options instead of listing them, as dossiq's IV3 taakveld picker does. Declare `optionsFrom` on a field (or in `fieldOverrides`), or `x-options-from` on the register schema property:

```json
{ "taakveld": { "optionsFrom": { "register": "dossiq", "schema": "taakveld", "valueField": "code", "labelField": "name" } } }
```

`optionsFrom` is `{ register, schema, filter? }` (OpenRegister objects; tokens in `filter` resolve) or `{ url, params?, responsePath? }` (an app endpoint), the shape a dashboard page filter takes. `valueField` and `labelField` are dot-paths into a row: by default the value is `id` (else the object's uuid) and the label `title` (else `name`, else the value).

A source that lives in another app can name it in `requiresApp`. While that app is not installed the source is not read: the field is a plain text input, so the value can still be typed, with the block's `missingText` (translated) under it instead of the general "could not be loaded" line:

```json
{ "iv3TaskField": { "optionsFrom": { "register": "shillinq", "schema": "BbvTaakveld", "valueField": "code", "labelField": "name", "requiresApp": "shillinq", "missingText": "Install Shillinq to pick from the BBV list" } } }
```

The field becomes a select, or a multiselect on an array field. The form stores the option's value, never the row, and shows a held value by its label. The source is read once per dialog; typing filters those options on their label or value. A read that fails or gives no options turns the field into a text input with a line saying so, as a concept-scheme choice does. A source that answers with no options yet (a list that fills as the app is used) can say so in `emptyText` (translated), shown under that text input instead of the "could not be loaded" line; a read that fails keeps that line. [`CnAdvancedFormDialog`](./cn-advanced-form-dialog.md) reads the same declaration in its Properties tab.

## Object references (`$ref`)

A schema property that is an OpenRegister object reference renders as a **searchable dropdown of the referenced objects** (label = human name, value = UUID) instead of a free-text UUID box:

```js
// schema
{
  title: 'Case',
  required: ['title', 'caseType'],
  properties: {
    title: { type: 'string', title: 'Title' },
    // single reference → searchable single-select
    caseType: { type: 'string', format: 'uuid', $ref: 'caseType', title: 'Case type' },
    // array of references → searchable multi-select
    contacts: { type: 'array', items: { $ref: 'contact' }, title: 'Contacts' },
  },
}
```

```vue {static}
<CnFormDialog :schema="schema" :register="'zaken'" @confirm="onConfirm" />
```

**Behavior:**

- `fieldsFromSchema` resolves a `$ref` property to a `select` widget (or `multiselect` for `items.$ref`) and records `field.reference = { schema, multiple }`. The `$ref` value is the referenced **schema** slug.
- Pass the **`register`** prop so the dialog can fetch the referenced objects via `GET /api/objects/{register}/{schema}` (limit 100, server-filtered by the search term).
- Each object is mapped to `{ label, value }` where the label resolves through `title → name → naam → label → identifier → @self.name → id`.
- The value stored in `formData` is the **UUID** (single) or **array of UUIDs** (multiple) — never the full object. In edit mode the stored UUID is resolved to its label so the current selection displays.
- When `register` is empty (or the fetch fails) the field falls back to a plain text input — no regression, no console spew.

`CnIndexPage` threads its own `register` into the built-in `CnFormDialog` automatically, so reference fields resolve out of the box on manifest-driven and self-fetch pages.

## Nextcloud user references (`referenceType: "nextcloud-user"`)

A schema property that represents a Nextcloud user renders as a **searchable dropdown of real Nextcloud users** (label = display name, value = UID) instead of a free-text box. Mark the property with `referenceType: "nextcloud-user"` (preferred) — `format: "user"` / `format: "username"` work too:

```js
const schema = {
  title: 'Case',
  properties: {
    // single user → searchable single-select (stores the UID string)
    assignee: { type: 'string', referenceType: 'nextcloud-user', title: 'Assignee' },
    // array of users → searchable multi-select (stores an array of UIDs)
    watchers: { type: 'array', items: { referenceType: 'nextcloud-user' }, title: 'Watchers' },
  },
}
```

```vue
<CnFormDialog :schema="schema" @confirm="onConfirm" />
```

**Behavior:**

- `fieldsFromSchema` resolves a user-marked property to a `user-select` widget (or `user-multiselect` for an array) and tags it `field.userPicker = { multiple }`.
- Users are loaded from the core **autocomplete OCS endpoint** (`GET /ocs/v2.php/core/autocomplete/get`), which is available to **every authenticated user** (not just admins). Each suggestion is mapped to `{ label: <display name>, value: <uid> }`. The search is debounced (300 ms).
- The value stored in `formData` is the **UID string** (single) or **array of UIDs** (multiple) — never the display object. In edit mode the stored UID is resolved to its display name so the current selection shows (falling back to the UID itself when the name can't be resolved).
- No `register` prop is needed. If the OCS call fails the picker fails soft (empty options, no console spew) and the stored UID still displays.
- A `#field-<key>` slot still overrides the picker entirely.

### Inline create (`x-allow-create`)

Add `x-allow-create: true` to a `$ref` property (or to `items` of an array of references) and the field renders [`CnResourceSelect`](./cn-resource-select.md) instead of a read-only select. The user picks an existing object or types a name and chooses Create.

Create opens the referenced schema's own form on top of this one, in the same register, with the typed term in the label field (`x-label-field`, default `name`). Saving it selects the new object. Closing it leaves the field as it was. When the referenced schema cannot be loaded, the term alone is saved.

```js
// single reference the user can pick OR create
client: { type: 'string', format: 'uuid', $ref: 'client', 'x-allow-create': true, 'x-label-field': 'name', title: 'Client' }
// several
products: { type: 'array', items: { $ref: 'product', 'x-allow-create': true }, title: 'Products' }
```

The stored value is still the chosen (or freshly-created) object's UUID, or an array of them. Without the flag, a `$ref` stays a plain select of existing objects. `x-fill-from: { formKey: sourceKey }` copies values off the chosen object into this form.

The form the Create opens is, in this order: the field's own `createModal` (a `fieldOverrides` key naming a `kind: 'modal'` registry dialog), the `createOverride` or `createModal` of the index page that lists the referenced schema, else the schema's generic form. A field `createModal` is mounted on top of this form, not in the app's single modal slot, so a form that is itself a registry modal stays open underneath. It gets `initialData` with the typed term plus its `createModalProps`, where `@answer.<key>` is another answer of this form:

```json
{
  "client": { "createModal": "ClientCreateDialog" },
  "contact": { "createModal": "ContactCreateDialog", "createModalProps": { "client": "@answer.client" } }
}
```

The dialog reports the new object (or its id) with `created`; `close` without it leaves the field as it was.

`pickerFilter` scopes the picker's options by other answers: `"contact": { "pickerFilter": { "client": "@answer.client" } }` offers the contacts of the chosen client, and every contact while no client is chosen.

### Groups, languages and time zones

```js
team: { type: 'string', format: 'nc-group', title: 'Team' }
correspondenceLanguage: { type: 'string', format: 'language', 'x-default': 'current-language', title: 'Correspondence language' }
timezone: { type: 'string', format: 'timezone', 'x-default': 'current-timezone', title: 'Time zone' }
```

Groups come from the core autocomplete endpoint (display names, any signed-in user), with `cloud/groups` as fallback. `x-default: current-language` fills a new object with the user's Nextcloud language as a BCP 47 tag, cut to the primary subtag when the property's `pattern` only takes that. `x-default: current-timezone` fills the browser's time zone. Neither touches an existing object.

### Help behind the (i)

`x-help` on a property always shows the (i) popover with that text, while `description` stays the short line under the field. Checkbox and switch fields show their helper line and (i) too.

## Nextcloud-user picker (`format: "user"`, `widget: "user"`)

A `{ type: 'string', format: 'user' }` property (also `format: 'nc-user'` or `'username'`) renders a user picker that async-searches Nextcloud users (via the core `autocomplete/get` OCS endpoint) and stores the selected **uid** string. In edit mode the stored uid is resolved to its display name for the label.

```js
userUid: { type: 'string', format: 'user', title: 'Nextcloud user' }
```

## Enum toggle (`widget: "switch"`)

A 2-value `enum` property with `widget: 'switch'` renders as a toggle instead of a select: off maps to the **first** enum value, on maps to the **last**. The stored value stays an enum string, so an enum-driven `x-openregister-lifecycle` keeps working.

```js
approved: { type: 'string', enum: ['no', 'approved'], widget: 'switch', title: 'Approved' }
```

## Fields the data decides

A schema property may carry `x-openregister-extends-form`, declaring that picking its value brings further fields with it. A case type declares the extra questions its cases answer, and a functional admin adds them at runtime, so the schema cannot enumerate them.

```json
"caseType": {
  "type": "string",
  "$ref": "caseType",
  "title": "Case type",
  "x-openregister-extends-form": {
    "definitions": { "schema": "propertyDefinition", "filter": { "caseType": "$value" } },
    "values": { "schema": "caseProperty", "objectRef": "case",
                "definitionRef": "propertyDefinition", "valueKey": "value" }
  }
}
```

The dialog fetches the matching definitions on selection and renders them as ordinary fields, keyed `x-prop:<definition id>` so an admin-authored name can never collide with a real schema property. Changing the driving value clears the previous answers.

`confirm` then carries two arguments. A value row references the parent object, so it cannot be written in the same call, and posting a dynamic key to the parent schema would have OpenRegister drop it silently:

```js static
async onConfirm(formData, dynamic) {
  const saved = await store.saveObject('dossiq/case', formData)
  if (!dynamic) return
  for (const row of valueRecordsFor(dynamic.answers, dynamic.declarations[0].config, saved.id)) {
    await store.saveObject('dossiq/caseProperty', row)
  }
}
```

A host that ignores the second argument still posts a clean payload. Full reference: [fields the data decides](../utilities/dynamic-form-fields.md).

### Locking a dynamic field by a condition

A definition record can carry `readOnlyWhen` (a condition on the form's data, for example `{ "field": "originSystem", "op": "notEmpty" }`) and `readOnlyHint` (the reason). Name them in the declaration's `map` when the definitions schema calls them something else. While the condition holds, the field is read-only and the hint shows under it; without the condition the field stays editable.

## Cross-app semantic references (`referenceSemanticType`)

The semantic sibling of the `$ref` mechanism (ADR-048). A schema property can point at a **canonical semantic-type URI** instead of a local schema slug, so the form binds to whichever installed app provides that type — regardless of which register/schema it lives in:

```js
// schema
{
  title: 'Product',
  properties: {
    // resolves to the provider schema that implements this URI, in ANY app
    supplier: {
      type: 'string',
      title: 'Supplier',
      referenceSemanticType: 'https://schema.org/Organization',
      referenceSemanticApp: 'shillinq', // optional — names the expected provider app
    },
  },
}
```

**Behavior:**

- `fieldsFromSchema` surfaces `field.referenceSemanticType` and `field.referenceSemanticApp` onto the field descriptor (both `null` when the keys are absent — no behaviour change).
- On mount the dialog resolves each distinct URI **once** against OpenRegister's discovery endpoint `GET /apps/openregister/api/schemas/resolve-by-implements?uri=<uri>` → `{ resolved, registerSlug, schemaSlug, appId }`. Resolution is async; results are cached per URI, so the endpoint is hit at most once per URI, never per render.
- **Resolved** (some installed schema implements the URI) → the field is transformed into a `$ref` reference field pointed at the **provider's** register (`registerSlug`) and schema (`schemaSlug`) and rendered as a searchable object picker over that cross-app register. The chosen object's **UUID** is stored as the value.
- **Unresolved** (no installed provider, or the endpoint 404s / errors) → the field renders **disabled** with a mouse-over `title` tooltip and helper text: *"The `{appLabel}` app that provides `{typeLabel}` is not installed."* `typeLabel` is derived from the URI's last path segment; `appLabel` from `referenceSemanticApp` (fallback: a generic "supporting app"). The rest of the form stays fully editable and saveable.
- **While loading** → the field renders disabled (loading) and never crashes.

This reuses the same `register` fetch machinery as `$ref`, targeting the provider's register rather than the form's own `register` prop — so no extra props are needed.

## Field Overrides

The `fieldOverrides` prop accepts an object keyed by field name. Each override is merged onto the auto-generated field definition, so any field property can be changed.

`hidden: false` brings a property the schema marks `visible: false` onto this form, so a create form can ask for a field the record's detail page does not show (pipelinq's client website, address and notes). Lists and data widgets keep hiding it.

### A served layout (`layoutFrom`)

Some forms are arranged elsewhere, per value of one field: a form builder decides the order and the sections of a case type's create form. `layoutFrom: { key: 'caseType', handler: 'caseTypeLayout' }` calls the handler with `(value, formData)` whenever the `caseType` field changes, and lays its answer, a per-field overrides map such as `{ requester: { order: -1000, section: 'Applicant' } }`, over `fieldOverrides` key by key: what the answer says for a field wins, what it leaves out stays. `handler` is a function, or the name of a registry handler (a `kind: 'handler'` entry, a function-valued entry or a legacy customComponents function). On an `open-form` action it is the action's `layoutFrom`.

Nothing chosen, a null answer, an unknown handler or a call that fails leaves the form as `fieldOverrides` built it, so a layout service that is absent or down never blocks the form. A slower answer for an earlier value never replaces a later one.

### A served draft (`draftFrom`)

Some drafts are kept elsewhere, per value of one field: a form builder keeps the answers a person left half-filled for a case type. `draftFrom: { key: 'caseType', handler: 'caseTypeDraft' }` calls the handler with `(value, formData)` whenever the `caseType` field changes on a create form, and offers its answer, `{ values, updated }`, in the same note as a draft from an earlier visit: Restore takes the values into the form, Discard only hides the offer (the draft stays where it is kept). It is never applied by itself. A draft this browser kept is offered first. `handler` resolves as for `layoutFrom`; on an `open-form` action it is the action's `draftFrom`.

Nothing chosen, a null answer, an answer without values, an unknown handler or a call that fails offers nothing. A slower answer for an earlier value never replaces a later one. An edit form never asks.

### A key inside an object (`handling.teams`)

A `fieldOverrides` key (or an `includeFields` entry) can be a dotted path into an object property: `"handling.teams": { "label": "Teams" }` edits `teams` inside `handling` as a field of its own, with the widget its nested schema property asks for and `required` from that object's `required` list. The form saves `handling` with the edited key and every other key `handling` held, so a form that shows only the teams does not clear `handling.deadline`. An object property is otherwise left out of a form unless its schema or a field override names a `widget` (`"settings": { "widget": "json" }`).

### An optional object (`widget: "object-switch"`)

An object property that is either there or not, such as a field rule's `condition`, gets a switch: `"condition": { "widget": "object-switch", "label": "Only in some cases", "defaults": { "kind": "fieldPresent" } }`. On fills it with `defaults`, off writes `null`. Its keys are fields at dotted paths (`condition.kind`), shown with `visibleWhen: { "field": "condition", "truthy": true }`; while the switch is off they are not saved and the object stays `null`.

### `unique`

`"order": { "unique": { "filter": { "caseType": "@objectId" } } }` refuses a value another stored object of the schema already has, among the objects the filter matches (`unique: true` compares with all of them). It is checked when the reader saves, against the form's `register` and schema; a clash shows on the field ("Order is already used; choose another value."). When the check cannot be made, the save goes on and the server decides.

### Rules between fields

These keys let one field follow another. A condition takes the shapes `visibleWhen` takes (`{ field, equals }`, `notEquals`, `in`, `notIn`, `truthy`, `falsy`, `empty`, `notEmpty`), the shared `{ field, op, value }` grammar of [CnFormPage](cn-form-page.md) and [visibleWhen](../utilities/visible-when.md) (`eq`, `neq`, `in`, `gt`, `gte`, `lt`, `lte`, `empty`, `notEmpty`, …), or `{ all: [...] }` and `{ any: [...] }` of them. Both forms decide a condition with the same predicate, so it means the same in a dialog and on a page.

| Key | What it does |
|-----|--------------|
| `requiredWhen` | The field is required while the condition holds, with the asterisk and the error that go with it. |
| `warnWhen` | `{ when, text }` (or a list): a note under the field while `when` holds. It does not block the save. |
| `clearWhenHidden` | While `visibleWhen` hides the field, the save writes it empty (`null`, or `[]` for a list), so a value the reader can no longer see does not stay behind. |
| `stored: false` | The field steers the form and is not saved. It may be a key the schema does not have, given a `type` (default `boolean`), a `label` and a `widget`. `initialWhen` sets its starting value from the loaded values. |
| `placeholderFrom` | A text field's placeholder is another field's value, as the public label shows the status name. |
| `optionSwatches`, `optionIcons` | A colour (`{ "blue": "var(--color-primary)" }`) or an icon per option value, drawn before the option's label. |
| `sectionCollapsed` | Makes the field's `section` foldable from its heading; `true` opens it folded ("More options"). |

A property form's choice list, as dossiq's property form has it:

```json
"choiceList": { "stored": false, "label": "Choice list", "widget": "switch", "initialWhen": { "any": [{ "field": "propertyType", "equals": "enum" }, { "field": "enumValues", "notEmpty": true }] } },
"enumValues": {
  "widget": "lines",
  "visibleWhen": { "field": "choiceList", "truthy": true },
  "clearWhenHidden": true,
  "requiredWhen": { "all": [{ "field": "choiceList", "truthy": true }, { "field": "conceptScheme", "empty": true }] },
  "warnWhen": { "when": { "all": [{ "field": "conceptScheme", "notEmpty": true }, { "field": "enumValues", "notEmpty": true }] }, "text": "The concept scheme wins over these choices." }
}
```

`optionsFrom` can follow another field: `@answer.<key>` in it is that field's value, and the source is read again when the value changes. `where` keeps the rows whose fields equal its values and `itemsPath` reads the options from a list in each row, so a property type's formats come from the vocabulary: `{ "url": "/apps/openregister/api/schemas/property-vocabulary", "responsePath": "types", "where": { "type": "@answer.propertyType" }, "itemsPath": "formats", "hideWhenEmpty": true }`. With `hideWhenEmpty` the field is left out while there are no options.

`optionsFrom` takes a `groupField` too: the options of one group stay together, groups in the order they first appear, and each option shows its group before its label.

### Conditions from the schema

An administrator can set the same rules on the schema itself, without a manifest. `fieldsFromSchema` reads two property annotations into `visibleWhen` and `requiredWhen`:

```json
"complaintCategory": {
  "type": "string",
  "x-openregister-visible-when": { "field": "requestType", "op": "eq", "value": "Klacht" },
  "x-openregister-required-when": { "field": "requestType", "op": "eq", "value": "Klacht" }
}
```

The field shows only for a complaint and is required while it shows. A hidden field is dropped from the form data, so it is not sent. Only a local condition is read from a schema: one that names an `endpoint` or a `source` is ignored with a console warning, because a schema is data and must not make the form call a URL. A field override in the manifest wins over the annotation.

The form checks required-when before sending; OpenRegister enforcing it on save is its own change. Until then, an administrator who needs the server to refuse uses `x-openregister-validations`. When OpenRegister refuses a save with such rule entries (`{ properties, message }`), `parseResponseError` puts each message under every property it names and keeps an entry that names none as the message above the form.

A host can require more than the schema does, per administration: `requiredFields: ['costCenterCode']` on the dialog (or `config.requiredFields` on an index page, also as a map keyed by schema slug) marks those fields required and refuses them empty. Shillinq passes its `FieldRequirement` records this way; its listener stays the enforcement.

`x-openregister-dependent-values` narrows a select to the values allowed for the controlling field's value, see [Fields the data decides](#fields-the-data-decides).

### `section`

`section` groups fields under a heading (board PqTicketBewerken). A field whose `section` differs from the visible field before it opens a new group with that heading, across both columns; the heading goes through the app's translate function. Sections follow the field order, so set `order` to keep each section's fields together:

```js
fieldOverrides: {
  title: { section: 'The ticket', order: 1 },
  description: { section: 'The ticket', order: 2 },
  assignee: { section: 'People', order: 3 },
  requester: { section: 'People', order: 4 },
  dueDate: { section: 'Dates and links', order: 5 },
  visibleToClient: { section: 'Visible to the client', order: 6 },
}
```

A form without `section` keys renders as before.

### `widget` naming a registered component

A `widget` that is not one of the form's own widget names is looked up as a registered component: the v2 registry (`registry` on CnAppRoot, any entry with a `component`) first, then the `customComponents` map. When one answers, it is mounted as the field's control (board DqNieuweZaak, the Aanvrager picker). It receives `value` and `modelValue` (the field's value), `field` (the field descriptor), `formData` (every answer, so its choices can follow another field, such as a pipeline's stages after the chosen pipeline), `error` and `disabled`, and writes the value back by emitting `input` or `update:modelValue`. An answer that goes with the value, such as a stage's order next to the stage, it writes by emitting `set-field` with `{ key, value }`. The built-in names (`text`, `select`, `textarea`, `user` and the rest) always draw the built-in control, and a name nothing answers to falls back to the text input.

```js
fieldOverrides: {
  applicant: { widget: 'ApplicantPicker' },
}
```

### `hintWidget`

`hintWidget` names a registered component shown under the field's control. It receives `field`, `value` (the field's value) and `formData` (every answer), so it can follow what the user types, such as a list of colleagues whose skills cover the chosen category. A name nothing answers to shows nothing.

```js
fieldOverrides: {
  category: { hintWidget: 'CategoryRoutingHint' },
}
```

A hint widget may also report on the value, for a check only the server can
make (a segment's rules sized by a preview call):

- `$emit('invalid', message)` holds Save and shows `message` in the footer;
  `$emit('invalid', null)` releases it.
- `$emit('node-errors', { '$.children[1]': 'message' })` shows those messages
  on the nodes of a `conditionGroup` field, beside its `conditionGroup.errors`.

Both reset when the form opens again.

### `look: "search"`

A single select field drawn as a search field ([CnSearchSelect](./cn-search-select.md)): a magnifier instead of the chevron, and rows with initials or an icon, the name, a secondary line and a check on the chosen one (DqOverdragen "Nieuw team"). `optionSecondary` is a template filled from each option, `optionAvatar: true` draws the initials, `optionIcon` names one icon for every row. A Nextcloud-user field keeps its own picker.

```json
"fieldOverrides": { "team": { "look": "search", "optionSecondary": "{members} leden · {focus}", "optionAvatar": true } }
```

### `enumLabels`

For `select` fields backed by an `enum`, the dropdown displays raw enum values by default. Use `enumLabels` to provide human-readable labels:

```js
fieldOverrides: {
  type: {
    enumLabels: { internal: 'Internal', mongodb: 'MongoDB' },
  },
}
```

The `enumLabels` object maps each enum value to its display label. Values without a mapping fall back to the raw value.

A schema can declare the same map itself, so the labels live next to the enum instead of being repeated in every page that renders it:

```json
{
  "status": {
    "type": "string",
    "title": "Status",
    "enum": ["ingediend", "afgekeurd"],
    "x-enum-labels": { "ingediend": "Submitted", "afgekeurd": "Rejected" }
  }
}
```

`fieldsFromSchema()` puts that on the field as `enumLabels`; a `fieldOverrides` entry still wins. The same map is read by `CnCellRenderer` (the status badge on index/detail surfaces) and by `filtersFromSchema()`, so one declaration covers all three.

### Translation

Everything the user reads is run through the host app's `cnTranslate` (provided by `CnAppRoot`): the dialog heading built from `schema.title`, each field label and description (from the property `title` / `description`), and each enum option label. The stored value is never translated — the option's `id` stays the raw schema code, so what is saved, sorted and filtered is unaffected.

Because enum labels resolve through `x-enum-labels` **before** translation, the catalogue key is the English label (`"Submitted"`), not the stored code. That matters when the code is not English: without the map, an English session would read `ingediend` and there would be no English source key for the catalogue to be built on.

## Live demo

```vue
<template>
  <div>
    <button @click="open = true" style="padding: 6px 16px; border-radius: 4px; background: var(--color-primary-element); color: white; border: none; cursor: pointer;">New contact</button>
    <CnFormDialog
      v-if="open"
      ref="dlg"
      dialog-title="New contact"
      :fields="fields"
      @confirm="onConfirm"
      @close="open = false" />
  </div>
</template>
<script>
export default {
  data() {
    return {
      open: false,
      fields: [
        { key: 'name', label: 'Name', widget: 'text', required: true },
        { key: 'email', label: 'Email', widget: 'email' },
        { key: 'notes', label: 'Notes', widget: 'textarea' },
      ],
    }
  },
  methods: {
    async onConfirm(formData) {
      await new Promise(r => setTimeout(r, 800))
      this.$refs.dlg.setResult({ success: true })
    },
  },
}
</script>
```

## Usage

### Basic (schema-driven)

```vue {static}
<CnFormDialog
  :schema="schema"
  :item="editItem"
  :exclude-fields="['id', 'created', 'updated']"
  @confirm="onFormConfirm"
  @close="editItem = null">
  <!-- Custom field for 'notes' -->
  <template #field-notes="{ field, value, updateField }">
    <RichTextEditor :value="value" @input="updateField('notes', $event)" />
  </template>
</CnFormDialog>
```

### Async select with custom option rendering

```vue {static}
<CnFormDialog
  :fields="fields"
  dialog-title="Add User to Organisation"
  confirm-label="Add User"
  @confirm="onConfirm"
  @close="onClose">
  <!-- Rich dropdown options for organisation -->
  <template #field-organisation-option="{ name, description, users, isDefault }">
    <div class="org-option">
      <div>
        <strong>{{ name }}</strong>
        <span v-if="isDefault" class="badge">Default</span>
      </div>
      <p v-if="description">{{ description }}</p>
      <span class="meta">{{ users?.length || 0 }} members</span>
    </div>
  </template>

  <!-- Simpler display for the selected value -->
  <template #field-organisation-selected-option="{ name }">
    <span>{{ name }}</span>
  </template>

  <!-- Info note below the form -->
  <template #after-fields>
    <NcNoteCard type="info">
      Select an organisation to add the user as a member.
    </NcNoteCard>
  </template>
</CnFormDialog>
```

```js {static}
// In setup / data:
const fields = [
  {
    key: 'organisation',
    widget: 'select',
    label: 'Organisation',
    required: true,
    enum: async (query) => {
      const results = await orgStore.search(query, 20, 0)
      return results.map(org => ({ label: org.name, id: org.uuid, ...org }))
    },
    debounce: 500,
  },
  {
    key: 'user',
    widget: 'select',
    label: 'User',
    enum: async (query) => {
      const users = await userApi.search(query)
      return users.map(u => ({ label: u.displayName, id: u.id }))
    },
  },
]
```

## Board look

Set `look: "board"` in the manifest (or pass `look="board"` to the dialog) and the dialog draws the board dialog of the screens. An app that sets nothing renders exactly as before.

| Prop | Default | What it does |
| --- | --- | --- |
| `look` | follows the app | `board` or `nextcloud`. The prop wins over the app. |
| `width` | per component | `confirm` (560), `form` (640) or `wizard` (720). No other width is reachable. |
| `eyebrow` | empty | A context line above the title, 13px in sentence case. Not part of the accessible name. |
| `subtitle` | empty | A sentence under the title. |

Widths are capped at the viewport minus 32px. Theme hooks: `--cn-dialog-danger` (fill of a destructive primary, default `--color-error`), `--cn-dialog-eyebrow-color`, `--cn-dialog-eyebrow-transform` (`uppercase` for capitals) and `--cn-dialog-eyebrow-tracking`.

### Fields

While a visible required field is still empty, Save stays disabled and the footer says which, in form order: *"Fill in: Subject, Requester name"* (`data-testid="cn-form-dialog-missing-required"`, an `aria-live="polite"` button). Clicking it opens the field's section when it is folded, scrolls the first empty field into view and focuses its control, so a required field below the fold of a long form no longer leaves a disabled Save unexplained. An empty string, `null` and an empty list count as empty, the same as the Save gate (`missingRequiredFields`, read by `requiredFieldsFilled`).

In the board look each field draws its label above the control (14px/600, 6px gap) with "(optional)" in grey after it on optional fields. Required fields carry no asterisk and set `aria-required="true"`; the Nextcloud look keeps " *". The word comes from the `optionalLabel` prop. A field error sits between the label and the control with an icon and a 2px error border; the hint stays under the control. In both looks an invalid control is `aria-invalid="true"` and `aria-describedby` lists the error before the hint.

A field with `width: "half"` (through the schema or `fieldOverrides`) takes one cell of a `repeat(auto-fit, minmax(220px, 1fr))` grid, so two short fields share a row from 456px and stack below that.

With drafts on, "Save draft" moves to the far left of the footer as a tertiary button, with the draft-state live region beside it.

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnFormDialog.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnFormDialog/CnFormDialog.vue) and update automatically whenever the component changes.

<GeneratedRef />

## Registry-backed fields (`x-openregister-property-source`)

A property that declares `x-openregister-property-source` (`provider`, `mode`, `config`) gets the `property-source` widget: [`CnPropertySourceField`](./cn-property-source-field.md), a type-ahead over integriq's registries. The descriptor carries `propertySource: { provider, mode, config }`. With `mode: "default"` and `config.fill`, a pick fills empty sibling fields and asks once before replacing values the user typed. A `fieldOverrides.<key>.widget` wins over the declaration.

## Duration and sub-objects widgets

`format: duration` selects the `duration` widget ([`CnDurationField`](./cn-duration-field.md)). A field override with `timer`, `autoStart`, `norm` and `normLabel` draws it as a running clock. An array of objects keeps its current widget unless the property declares `x-widget: sub-objects` or a field override names it; then [`CnSubObjectsField`](./cn-sub-objects-field.md) renders the rows as a table and `validate()` checks each row against `items.required`. `CnFormPage` does not render these two widgets yet.

## Child records

A property that is an array of references with `inversedBy` (or one naming `widget: "child-records"`) renders a [`CnChildRecordsField`](./cn-child-records-field.md): an editable table of the child schema's records. The children are kept out of the `confirm` payload; call `setResult({ success: true, id })` with the saved parent's id and the dialog saves them in one bulk save and one bulk delete, naming any row that was refused. A failing row blocks the submit and names the row and field.

## Choices bound to a concept scheme

A property that names an OpenRegister concept scheme, as `conceptScheme: "woo-categorieen"` or `x-openregister-concepts: { scheme, store, contextProperty }` (alone, or on the `items` of an array), renders as a select (a multiselect for an array). The options are not on the schema: the dialog asks `GET /apps/openregister/api/vocabulary/options` with the schema, the property key and the user's language, offers the options in OpenRegister's order with their labels, and stores the option's `value` (the concept uri, or its notation when `store` is `notation`) as a string, or an array of strings.

- If the request fails or returns nothing, the field falls back to a text input with a line saying the list could not be loaded. OpenRegister still refuses a value outside the scheme on save.
- A held value the scheme no longer offers is resolved through the concept route and shown by its label with "no longer offered". It stays until the user changes it.
- With `contextProperty`, the current value of that field is sent as `context` and the options are requested again when it changes; a chosen value that is no longer offered is kept and marked, not cleared.

## File properties

A schema property of `type: "file"` renders as a [CnFileField](./cn-file-field.md), and an array whose items are files renders one that takes several. The accepted types come from the property's `allowedTypes` and the size limit from its `maxSize`, so the form refuses early what the server would refuse late. `capture: "environment"` or `"user"` on the property opens the device camera.

A file under 1 MB travels inline in the saved payload. When `maxSize` is above 1 MB, bigger files are held and uploaded to the saved object's files after the save (`POST .../{id}/filesMultipart`), with progress, and their references are written onto the property. If an upload fails the object stays saved, the dialog names the file and offers Retry.

## Live values

A field can carry `assign` rules (for example through `fieldOverrides`): `[{ when, value }]`, where `when` is a local `visibleWhen` condition and `value` a literal, `@answer.<field>` or a sentinel token. The first matching rule sets the field when an answer it reads changes; once the person edits the field by hand its rules stop. A new record also opens with the rules and defaults applied to empty fields. A schema property's `default` may be a token: `@me`, `@me.displayName`, `@me.email`, `@today`, `@now` or `@object.<field>` (from `initialData`), resolved when a new record opens; editing never replaces stored data with a default. See [CnFormPage](./cn-form-page.md#live-values) for an example of each.
