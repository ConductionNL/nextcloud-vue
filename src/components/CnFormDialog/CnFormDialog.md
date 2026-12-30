Create mode — `item` is null, fields generated from schema:

```vue
<template>
  <div>
    <NcButton type="primary" @click="show = true">Add contact</NcButton>
    <CnFormDialog
      v-if="show"
      ref="formDialog"
      :item="null"
      :schema="schema"
      @create="onCreate"
      @close="show = false" />
  </div>
</template>
<script>
export default {
  data() {
    return {
      show: false,
      schema: {
        title: 'Contact',
        properties: {
          name: { type: 'string', title: 'Full name', description: 'First and last name' },
          email: { type: 'string', title: 'Email', format: 'email' },
          phone: { type: 'string', title: 'Phone number' },
          status: {
            type: 'string',
            title: 'Status',
            enum: ['active', 'inactive', 'pending'],
            default: 'active',
          },
          notes: { type: 'string', title: 'Notes', description: 'Optional notes', contentMediaType: 'text/plain' },
        },
        required: ['name', 'email'],
      },
    }
  },
  methods: {
    async onCreate(formData) {
      await new Promise(resolve => setTimeout(resolve, 600))
      this.$refs.formDialog.setResult({ success: true })
    },
  },
}
</script>
```

Edit mode — pre-populate form with `item` data:

```vue
<template>
  <div>
    <NcButton @click="show = true">Edit contact</NcButton>
    <CnFormDialog
      v-if="show"
      ref="formDialog"
      :item="item"
      :schema="schema"
      @edit="onEdit"
      @close="show = false" />
  </div>
</template>
<script>
export default {
  data() {
    return {
      show: false,
      item: { id: 1, name: 'Jane Smith', email: 'jane@example.com', status: 'active', notes: '' },
      schema: {
        title: 'Contact',
        properties: {
          name: { type: 'string', title: 'Full name' },
          email: { type: 'string', title: 'Email', format: 'email' },
          status: { type: 'string', title: 'Status', enum: ['active', 'inactive', 'pending'] },
          notes: { type: 'string', title: 'Notes', contentMediaType: 'text/plain' },
        },
        required: ['name', 'email'],
      },
    }
  },
  methods: {
    async onEdit(formData) {
      await new Promise(resolve => setTimeout(resolve, 600))
      this.$refs.formDialog.setResult({ success: true })
    },
  },
}
</script>
```

## Additional props

### Functional props

| Prop | Default | Description |
|---|---|---|
| `templateSource` | `null` | `{ register, schema }`: a create form offers the record templates of that register and schema in a "Start from a template" picker. |
| `dialogTitle` | `''` | Dialog title. Defaults to `'Create {schema.title}'` or `'Edit {schema.title}'` when empty. |
| `initialData` | `{}` | Seed values for CREATE mode, keyed by field. Merged over the schema defaults when opening a new-item form. Use it to pre-link a child to its parent when adding from a detail page (e.g. `{ lead: '<uuid>' }`). |
| `lockedFields` | `[]` | Field keys rendered read-only (disabled) and immutable — typically the parent reference seeded via `initialData` so the user can't repoint a child away from the record it was created under. |
| `excludeFields` | `[]` | Array of field keys to exclude from the auto-generated form. |
| `includeFields` | `null` | Array of field keys to include (whitelist mode). Null means all fields. |
| `fieldOverrides` | `{}` | Per-field override objects passed to `fieldsFromSchema`. A `widget` that names a registered component (v2 registry, then `customComponents`) mounts it as the field's control, with `value`/`modelValue`, `field`, `error` and `disabled`, writing back on `input` or `update:modelValue`. |
| `layoutFrom` | `null` | A layout served for the value one field holds, laid over `fieldOverrides`: `{ key, handler }`. When the `key` field changes, `handler(value, formData)` (a function or a registry handler name) answers a per-field overrides map or null. A null answer or a failed call leaves the form as `fieldOverrides` built it. |
| `draftFrom` | `null` | A draft served for the value one field holds, on a create form: `{ key, handler }`. When the `key` field changes, `handler(value, formData)` answers `{ values, updated }` or null. The draft is offered with Restore and Discard and never applied by itself; a draft this browser kept is offered first. Discard only hides it. |
| `nameField` | `'title'` | Which field is the "name" of the item (used in result messages). |
| `size` | `'normal'` | NcDialog size — `'small'`, `'normal'`, or `'large'`. |
| `dynamicLoadingLabel` | `'Loading the fields this choice adds.'` | Text shown while the fields a chosen value brings with it are being fetched. See *Fields the data decides* below. |
| `preloadedDefinitions` | `{}` | Definition records the caller already read, per driving field, so the form does not read them again: `{ caseType: { value: '<uuid>', records: [...] } }`. Used only while the field holds exactly that `value`. |

### Draft props

| Prop | Default | Description |
|---|---|---|
| `recoverDraft` | `true` | Keep what the user typed in browser storage and offer it back when this form reopens. Local only — nothing reaches the server until they save. |
| `allowDraft` | `false` | Offer a **Save draft** button that stores the record with a draft marker instead of validating it. Inert unless the schema declares `draftField`. |
| `draftField` | `'isDraft'` | The boolean property that marks a record as a draft. |
| `draftAppId` | `''` | The app the draft belongs to, for the storage key. |
| `draftUserId` | `''` | Who is typing, for the storage key. Empty: the signed-in Nextcloud user, and `anonymous` only when nobody is signed in. |

#### What the draft does and does not do

The draft is **offered, never applied**. Reopening the form shows a bar with
Restore and Discard; the values go in only when somebody presses Restore. A form
that filled itself would be indistinguishable from one the server prefilled, and
somebody would submit last week's answers without knowing they were there.

The user is part of the storage key. A shared browser profile at a service
desk is the ordinary case in a municipality, and a draft keyed without the user
hands the next person at the counter what the last one typed. Without
`draftUserId` the dialog uses the signed-in Nextcloud user. A draft stored
under `anonymous` is removed, never offered, once somebody is signed in.

A draft is written only after a person changes a field, and only while that
field differs from the value the form opened with. Opening a dialog, or the
form filling in values by itself, writes nothing and shows no Saving or Saved.

A draft is dropped rather than offered when it is more than seven days old, when
the record has been saved by somebody else since it was written, or when the
stored entry cannot be read. The local copy is cleared on a **successful** save
only: a failed save is exactly when somebody needs their typing back.

`allowDraft` needs both halves. The host asks for the button, and the schema has
to declare `draftField` for there to be anywhere to record it — writing a
property the schema does not carry has OpenRegister drop it with a 200 and an
object back, so the record would read as published while the user was told it
was a draft.

Save draft is the one path around required-field validation, which is the point
of a draft, and it is reachable only by pressing a button that says so. It emits
`draft-saved` with the payload; the host saves it and calls `setResult()` as it
would for a confirm.

### Slots

| Slot | Description |
|---|---|
| `before-fields` | Rendered before the first auto-generated field (after the `#form` slot check). Useful for adding introductory text or non-schema inputs. |
| `after-fields` | Rendered after the last auto-generated field. |
| `form` | Replace the entire auto-generated form. Scoped: `{ fields, formData, errors, updateField }`. |
| `field-{key}` | Replace a single auto-generated field. Scoped: `{ field, value, error, updateField }`. |
| `field-{key}-option` | Customize dropdown option rendering for a select/multiselect/tags field. |
| `field-{key}-selected-option` | Customize selected option display for a select/multiselect/tags field. |

### Label customization

All user-visible strings have props so they can be pre-translated by the consumer app.

| Prop | Default (English) | Description |
|---|---|---|
| `successText` | `'{title} saved successfully.'` | Message shown after a successful save. |
| `cancelLabel` | `'Cancel'` | Label for the dismiss button before the action is confirmed. |
| `closeLabel` | `'Close'` | Label for the dismiss button after the result is shown. |
| `confirmLabel` | `''` | Confirm button label. Defaults to `'Create'` or `'Save'` depending on mode. |
| `footnote` | `''` | A note the form closes on, under its fields, with an information icon. The host translates it. Empty shows none. |
| `confirmIcon` | `''` | MDI icon name on the Confirm button (`SwapHorizontal`, `Archive`, `Send`, `Gavel`). Defaults to Plus when creating, else a save icon. |
| `feedback` | `true` | Toast the write: "Saved {title}" on success, the server's message on failure. `false` suppresses the toasts only. |
| `confirmDisabled` | `false` | Keep the Confirm button disabled regardless of the form state. |
| `noClose` (`no-close`) | `false` | Leave the dialog only through its buttons: no header close button, and Escape or a backdrop click does nothing. For a host moving off an `NcDialog` that had `no-close`. Off, the dialog blocks closing only while it saves. |
| `cancelIcon` (`cancel-icon`) | `''` | MDI icon name on the Cancel / Close button (`Cancel`). Empty draws no icon. |

## Fields the data decides

A schema property may carry `x-openregister-extends-form`, declaring that picking its value brings further fields with it: a case type's extra questions, a product line's attributes. The dialog fetches those definitions on selection and renders them as ordinary fields, keyed `x-prop:<definition id>`.

`confirm` then carries two arguments. The first is the object's own fields; the second is `{ answers, declarations }`, or `null` for a schema that declares nothing. The split matters: a value row references the parent object, so it cannot be written in the same call, and posting a dynamic key to the parent schema would have OpenRegister drop it silently.

```js static
async onConfirm(formData, dynamic) {
  const saved = await store.saveObject('dossiq/case', formData)
  if (!dynamic) return
  for (const row of valueRecordsFor(dynamic.answers, dynamic.declarations[0].config, saved.id)) {
    await store.saveObject('dossiq/caseProperty', row)
  }
}
```

Full reference: [fields the data decides](../../docs/utilities/dynamic-form-fields.md).

### A section for the chosen record's fields

The declaration may give the fields it adds a section of their own:
`"section": { "heading": "Details of the {label}", "note": "These fields come
from the case type. Another case type asks other fields.", "fallback": "Details
of the case type" }`. `{label}` is the chosen record's title; the note is a line
under the heading; `fallback` is the heading while no title can be read.
Choosing another record renames the heading and replaces the fields under it.

## Fields the chosen record answers

Where `x-openregister-extends-form` ADDS fields, `x-openregister-prefill` fills
ones the schema already declares. A case type knows the status a case of its
kind starts in and who normally handles it, so the person filing one should not
have to retype either.

```json static
{
  "caseType": {
    "type": "string",
    "$ref": "caseType",
    "x-openregister-prefill": {
      "fields": {
        "title": "title",
        "status": "initialStatus",
        "assignee": "defaultAssignee"
      }
    }
  }
}
```

`fields` reads as `{ targetProperty: sourceProperty }`, resolved against the
chosen record. Two rules keep it safe:

- **Only an empty target is written.** A title someone typed before picking a
  case type survives, and so does one they typed after. A field that was
  prefilled is no longer empty, so switching case type again does not overwrite
  the first type's answer either.
- **Create mode only.** In edit mode a blank field is a decision someone
  already made about an existing record, and filling it on open would rewrite
  that decision.

A source the record leaves empty writes nothing, so a case type with no default
assignee prefills the status it does know rather than blanking the assignee.
Add `schema` and `register` to the block when the record does not live in the
picker's own `$ref` target.

A source can also turn a duration into a date. `{ "from": "processingDeadline",
"as": "dateAfter" }` reads the record's ISO 8601 duration (`P28D`, `P6W`, `P1M`)
and writes the date that long after today as `YYYY-MM-DD`, so choosing a case
type with a 28-day term fills the planned end date four weeks out. A value that
is no duration writes nothing.

```json static
{ "fields": { "plannedEndDate": { "from": "processingDeadline", "as": "dateAfter" } } }
```

## Two-column layout

`columns: 2` pairs the fields up, which roughly halves the scrolling on a form
that asks more than a handful of questions. Pair it with `size="large"`, or the
two columns are merely two narrow ones.

```html static
<CnFormDialog :schema="caseSchema" size="large" :columns="2" />
```

Textareas, JSON editors and code editors still span the full width, and the
layout collapses back to one column below 700px. A field override can ask for
the full width on any other field with `width: 'full'`, and a textarea is as
many lines high as its override's `rows` (default 4):

```json static
{ "fieldOverrides": { "title": { "width": "full" }, "description": { "widget": "textarea", "rows": 3 } } }
```

In the board look a textarea is three lines tall on the normal leading; a field
with its own `rows` is that many lines tall instead.

A manifest `open-form` action declares `size` and `columns` directly:

```json static
{ "id": "new-case", "type": "open-form", "size": "large", "columns": 2 }
```

### Asking for it from a host component

This dialog is mounted by five components, and each names the two keys the way
that component is configured. A page takes props, a widget reads its content
blob, and the manifest keys follow whichever it is.

| Host | Keys | Declared as |
|---|---|---|
| `CnActionButtons` (manifest `open-form`) | `size`, `columns` | action entry |
| `CnIndexPage` | `formSize`, `formColumns` | `pages[].config` |
| `CnDetailPage` | `formSize`, `formColumns` | `pages[].config` |
| `CnObjectListWidget` | `formSize`, `formColumns` | widget `content` |
| `CnObjectDataWidget` | `formSize`, `formColumns` | props |

`CnObjectListWidget` builds its create form from the whole target schema, so it
also reads `formIncludeFields`, `formExcludeFields` and `formFieldOverrides` off
the same content blob. A list scoped to four columns otherwise opened a create
dialog asking every property the schema declares, which is why consumers reached
for `allowCreate: false` instead of configuring it.

Only `CnActionButtons` forwarded `size` and `columns` before nextcloud-vue
2.46.0. The other four ignored both, so an app could open a two-column create
form from a detail page's header action and a one-column one for the same kind
of record from its index page's Add button, with nothing in either manifest to
explain the difference.

## Conditional field visibility (`condition` / `visibleWhen`)

A field can declare a `condition` (alias `visibleWhen`) descriptor that hides
the field until another field in the same form holds a matching value. The
condition is evaluated on every render against the current `formData`; when a
field transitions visible → hidden, its form-data value is cleared so stale
values are never submitted.

Supported predicates:

| Predicate | Shape | Passes when |
|---|---|---|
| `equals` | `{ field, equals: <scalar> }` | `formData[field] === equals` |
| `notEquals` | `{ field, notEquals: <scalar> }` | `formData[field] !== notEquals` |
| `in` | `{ field, in: [<scalar>, …] }` | `in` array contains `formData[field]` |
| `notIn` | `{ field, notIn: [<scalar>, …] }` | `notIn` array does NOT contain `formData[field]` |
| `truthy` | `{ field, truthy: true }` | `Boolean(formData[field]) === true` |
| `falsy` | `{ field, falsy: true }` | `Boolean(formData[field]) === false` |

Example — show an `arguments` JSON editor only when `jobClass` is a synchronisation action:

```js
[
  {
    key: 'jobClass',
    widget: 'select',
    label: 'Job class',
    enum: ['OCA\\OpenConnector\\Action\\SynchronizationAction', 'OCA\\OpenConnector\\Action\\PingAction'],
  },
  {
    key: 'arguments',
    widget: 'json',
    label: 'Arguments',
    condition: { field: 'jobClass', equals: 'OCA\\OpenConnector\\Action\\SynchronizationAction' },
  },
]
```

Hidden fields are also skipped by the built-in required-fields check and by
`validate()`, so a required-but-hidden field never blocks the confirm button.

Unknown predicates (none of `equals` / `notEquals` / `in` / `notIn` / `truthy` /
`falsy` present) log a warning and keep the field visible — a safer default than
silently hiding a user-facing input.

## Integration single-entity widgets (AD-18)

| Prop | Default | Description |
|---|---|---|
| `referenceContext` (`reference-context`) | `null` | Object context `{ register, schema, objectId }` forwarded to the integration single-entity widget rendered for fields that declare a `referenceType`. Optional. |

## Board look

The `optionalLabel` prop sets the word in "(optional)" after an optional field label. Required fields carry no asterisk in the board look.
