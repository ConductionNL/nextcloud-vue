# CnBulkEditDialog

Changes one field, or runs one lifecycle step, on every selected row as one OpenRegister bulk job. Nothing is written until the user has read the preview ("38 will change, 2 are skipped, here is why") and applied it. The preview and the outcome render in [CnBulkJobProgress](./cn-bulk-job-progress.md).

`CnIndexPage` mounts it for its built-in **Change a field** (`bulkEdit`) and **Run a step** (`bulkTransitions`) selection-strip actions. A host can mount it over its own list too.

## Two modes

- `mode: 'field'` offers only `fields` (the page's `bulkEdit.fields`), in that order, and renders the chosen property with the shared form field renderer: an enum is a select, a boolean a switch, a number a number field. An untouched empty value sends nothing; **Clear this field on every selected item** sends `null`. The job runs `openregister:set-properties`.
- `mode: 'step'` asks OpenRegister which lifecycle actions each selected row allows (`GET /api/objects/{id}/available-actions`) and offers those present on at least one row, each with how many rows allow it ("Withdraw (10 of 12)"). A row that does not allow the step is reported as skipped by the preview, with OpenRegister's reason. The job runs `openregister:transition`.

When `query` is set (the user chose **Select all N matching**), the job selects by that query instead of the ticked ids. A selection over the instance ceiling is refused by OpenRegister; the dialog names the ceiling and the count and writes nothing.

## Usage

```vue
<CnBulkEditDialog
  v-if="open"
  mode="field"
  :fields="['theme', 'status']"
  :schema="schema"
  register="publications"
  schema-ref="publication"
  :selected-ids="selectedIds"
  :row-href="(row) => `/apps/opencatalogi/publications/${row.objectUuid}`"
  @close="open = false"
  @done="refresh" />
```

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `mode` | String | `'field'` | `'field'` (Change a field) or `'step'` (Run a step) |
| `fields` | Array | `[]` | The property keys a user may change in bulk. Only these are offered; a key the schema lacks or holds read-only is left out |
| `schema` | Object | `null` | The page's schema object, whose `properties` describe the fields |
| `register` | String, Number | `''` | The register id or slug; a slug is resolved to its id |
| `schemaRef` | String, Number | `''` | The schema id or slug; defaults to `schema.id` |
| `selectedIds` | Array | `[]` | The ticked row ids |
| `query` | Object | `null` | The list query when every matching row was chosen; the job then selects by query |
| `total` | Number | `0` | How many rows the query selection holds |
| `rowHref` | Function | `null` | `(row) => url` for each outcome row, forwarded to `CnBulkJobProgress` |
| `translate` | Function | `null` | Translator for schema labels |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `close` | none | The dialog was closed |
| `running` | the job as last read | The dialog closed over a job that is still writing (committed, not finished); emitted just before `close`. `CnIndexPage` names such a job as "1 job running" until it stops |
| `done` | the finished job | The job ran to its end; `cn:page:refresh` is also emitted so built-in lists re-read |
