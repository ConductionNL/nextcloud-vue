Schema-driven editable grid — click any field to edit inline, save when ready:

```vue
<template>
  <div style="max-width: 600px;">
    <CnObjectDataWidget
      title="Contact details"
      :object-data="contact"
      :schema="schema"
      @save="onSave" />
  </div>
</template>
<script>
export default {
  data() {
    return {
      contact: {
        id: 'c-001',
        name: 'Jane Smith',
        email: 'jane@example.com',
        phone: '+31 6 12 34 56 78',
        status: 'active',
        notes: 'Key account contact',
      },
      schema: {
        properties: {
          name: { type: 'string', title: 'Full name' },
          email: { type: 'string', title: 'Email', format: 'email' },
          phone: { type: 'string', title: 'Phone' },
          status: { type: 'string', title: 'Status', enum: ['active', 'inactive', 'pending'] },
          notes: { type: 'string', title: 'Notes', contentMediaType: 'text/plain' },
        },
      },
    }
  },
  methods: {
    async onSave({ objectData, changes }) {
      await new Promise(resolve => setTimeout(resolve, 600))
      Object.assign(this.contact, changes)
    },
  },
}
</script>
```

Read-only mode — no inline editing:

```vue
<div style="max-width: 500px;">
  <CnObjectDataWidget
    title="Invoice details (read-only)"
    :object-data="{ id: 'inv-001', customer: 'Acme Corp', amount: 1250, currency: 'EUR', status: 'paid' }"
    :schema="{
      properties: {
        customer: { type: 'string', title: 'Customer' },
        amount: { type: 'number', title: 'Amount' },
        currency: { type: 'string', title: 'Currency' },
        status: { type: 'string', title: 'Status', enum: ['draft', 'sent', 'paid', 'overdue'] },
      },
    }"
    :editable="false" />
</div>
```

With `icon`, `objectType`, `store`, `columns`, `overrides`, `exclude`, `include`, and custom labels:

```vue
<template>
  <div style="max-width: 700px;">
    <CnObjectDataWidget
      title="Character info"
      :icon="characterIcon"
      object-type="characters"
      :store="objectStore"
      :object-data="character"
      :schema="schema"
      :columns="4"
      :overrides="{
        name:        { order: 1, gridColumn: 2 },
        description: { order: 2, gridColumn: 4, gridRow: 2 },
        status:      { order: 3 },
        internalId:  { hidden: true },
      }"
      :exclude="['createdAt', 'updatedAt']"
      :include="['name', 'status', 'description', 'owner']"
      save-label="Save character"
      discard-label="Undo changes"
      empty-label="No properties to display"
      @saved="character = $event" />
  </div>
</template>
<script>
import DatabaseOutline from 'vue-material-design-icons/DatabaseOutline.vue'
export default {
  data() {
    return {
      characterIcon: DatabaseOutline,
      objectStore: null,   // pass your Pinia objectStore instance here
      character: { id: 'ch-1', name: 'Gandalf', status: 'active', description: 'Istari wizard', owner: 'Tolkien' },
      schema: {
        properties: {
          name:        { type: 'string', title: 'Name' },
          status:      { type: 'string', title: 'Status', enum: ['active', 'inactive'] },
          description: { type: 'string', title: 'Description' },
          owner:       { type: 'string', title: 'Owner', readOnly: true },
          internalId:  { type: 'string', title: 'Internal ID' },
          createdAt:   { type: 'string', title: 'Created' },
          updatedAt:   { type: 'string', title: 'Updated' },
        },
      },
    }
  },
}
</script>
```

## Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `icon` | Object\|Function | `null` | MDI icon component shown in the card header |
| `objectType` | String | `''` | Registered object type slug used by `objectStore.saveObject()` |
| `store` | Object | `null` | Explicit Pinia objectStore instance; auto-detected via Pinia when omitted |
| `overrides` | Object | `{}` | Per-property config: `{ key: { order, gridColumn, gridRow, hidden, editable, label, widget, visibleWhen } }`. `visibleWhen` shows the field only when the shared visibility predicate holds for this object, in its local mode: `{ field, op, value }` (ops `eq`, `neq`, `in`, `empty`, ...), or `all` / `any` of those. It reads unsaved changes too. A rule that needs a request (`endpoint`, `source`) is ignored. Read grid only: the Edit form still offers the field. `format: 'date'` / `'date-long'` reads a date the board way ("3 okt", "3 okt 2026"). `format: 'duration'` reads an ISO period in words (`P28D` "4 weken"), and `extendBy` names the object's extension period, read as "4 weken, te verdagen met 2". `optionsFrom` (the form field's shape: `{ url, responsePath?, valueField?, labelField? }` or `{ register, schema }`) gives the inline picker its options, in the source's order, and names the stored value by the source's label; the schema's `enum` is the fallback when the source fails or gives nothing. |
| `columns` | Number | `3` | Number of CSS grid columns in the widget |
| `collapsedFields` (`collapsed-fields`) | Number | `null` | Number of fields shown while collapsed, with a "Show all N fields" button for the rest. `null` fits the cell: the whole rows that fit stay, and the button only appears when the cell overflows |
| `hideEmpty` | Boolean | `false` | Hide fields with no value instead of rendering an em dash. For discriminated supertypes (one `ticket` schema holding request/complaint/contactmoment), so the grid is type-aware without the schema enumerating which fields belong to which variant. Read grid only — the field being edited, a field with unsaved changes, and the Edit form stay visible; `false`/`0` are values and are never hidden. |
| `exclude` | Array | `[]` | Property keys to hide |
| `include` | Array | `null` | Property keys to show (whitelist; shows all when `null`) |
| `formSize` (`form-size`) | String | `'normal'` | NcDialog size for the full-form **Edit** dialog (`'small'`, `'normal'`, `'large'`). The widget already scopes that form with `include` / `exclude`, but a scoped form can still be long enough to want the room. |
| `formColumns` (`form-columns`) | Number | `1` | How many columns the **Edit** form flows its fields into (`1` or `2`). Pair `2` with `formSize: 'large'`, or the two columns are merely two narrow ones. Collapses back to one column below 700px. |
| `saveLabel` | String | `'Save'` | Label for the save button |
| `discardLabel` | String | `'Discard'` | Label for the discard button |
| `emptyLabel` | String | `'No data available'` | Label shown when no properties are displayable |
| `documentation-url` | String | `''` | Documentation link surfaced in the widget's overflow Actions menu (empty hides the Documentation item) |
| `widget-id` | String | `''` | Stable id forwarded to the widget chrome (falls back to `object-type`) |
| `metadata-label` | String | `'Metadata'` | Label for the Metadata item in the overflow Actions menu |
| `edit-label` | String | `'Edit'` | Label for the Edit action item that opens the full-form edit dialog |
| `show-title` | Boolean | `true` | Draw the header's title row. Set `false` in a tab panel, where the open tab already names the panel. The header still renders whenever the `actions` slot is filled, so the Save button an inline edit needs does not vanish with the title. It is needed because `title` carries a DEFAULT of `'Data'`: a host that wanted no title passed `undefined` and got the default instead. |
| `show-actions` | Boolean | `true` | Draw the overflow Actions menu in the header. Set `false` where the host already offers one within a few pixels, a tab panel being that case: the strip carries its own menu and the page header carries Edit, so the copy inside the panel bought a second menu and a header band to hold it. Inline editing does not depend on it, because a cell opens its editor when clicked and Save and Discard arrive in the `actions` slot as soon as there is an edit to commit. |
| `borderless` | Boolean | `false` | Drop the card border and background, for a host that draws its own (a tab panel). |
| `flush` | Boolean | `false` | Drop the content padding, for a host that supplies its own inset. |
| `chromeless` | Boolean | `false` | Draw no card at all: what a tab panel wants, in one prop instead of three. Implies `show-title="false"`, `borderless` and `flush`, and drops the header divider too. The Save button keeps its header. Forwarded to `CnWidgetWrapper`. |
| `footnote` | String | `''` | A muted line under the fields, through the host translate (DqZaakContact "Ontvangstbevestiging"). |
| `fixedColumns` | Boolean | `false` | Keep `columns` under the board look too, instead of fitting 200px columns (manifest `content.fixedColumns`). |
| `fieldLook` | String | `''` | `input` draws each value as an input box under its label; a click still edits it in place. Empty draws plain values. |

## Gallery preview

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `content` | `Object` | `null` | The widget's stored content; read only in `preview` (`title`, `columns`, `sampleSchema`, `sampleObject`). |
| `preview` | `Boolean` | `false` | Widget picker miniature: shows `content.sampleObject` through `content.sampleSchema`, read-only and without actions, and reads nothing. |
