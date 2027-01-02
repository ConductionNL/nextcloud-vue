---
sidebar_position: 4
---

# CnDetailGrid

Data-driven label-value grid for detail and information sections. Replaces the common pattern of manually writing `<div class="detail-item"><label>...</label><span>...</span></div>` with repeated CSS.

Supports two layout modes:
- **Grid** (default) — Responsive card grid with label stacked above value, left accent border
- **Horizontal** — Vertical list of rows with label on the left and value on the right

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `items` | `Array<{ label, value?, href?, empty?, previousValue?, previousDisplay? }>` | `[]` | Array of items to render. Each item needs a `label` (string) and optional `value` (string or number). Items without a `value` display `'-'` unless overridden by a slot. An item may also carry an `href`, which renders its value as a link, and `empty: true`, which marks a row whose value is a placeholder. A blank row gets the `cn-detail-grid__value--empty` class, so it reads as blank rather than as a value. An item with a numeric `value` and a numeric `previousValue` (the same field on the previous record of its group) shows an up, down or equal trend after the value (`cn-detail-grid__trend--up` / `--down` / `--equal`), labelled "Up from {previous}", "Down from {previous}" or "Same as before"; `previousDisplay` is the previous value as shown in that label. |
| `layout` | `'grid'` \| `'horizontal'` | `'grid'` | Layout mode. `'grid'` renders a responsive card grid. `'horizontal'` renders label-value rows. |
| `columns` | Number | `0` | Fixed number of grid columns. Only applies to `layout="grid"`. Set to `0` (default) for responsive auto-fit behavior. |
| `minItemWidth` | Number | `250` | Minimum width (px) for auto-fit grid items. Only applies when `columns` is `0` and `layout` is `'grid'`. |
| `labelWidth` | Number | `150` | Minimum width (px) for labels in horizontal mode. |
| `accent` | Boolean | `true` | Show a left accent border (primary color) on each item. |
| `emptyLabel` | String | `'No details available'` | Text shown when the `items` array is empty and no default slot is provided. |
| `object` | `Object\|null` | `null` | Optional OR object backing the grid. When set AND it carries `_translationMeta.translatedFrom`, a [`CnTranslatedBadge`](./cn-translated-badge.md) is rendered above the items so the user sees `(translated from {sourceLanguage})`. Auto-hides via the badge's own `v-if` for source-of-truth objects. Introduced by the `cn-detail-translation-aware-surfacing` change. |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `#item-{index}` | `{ item, index }` | Override the **value** portion of a specific item. Useful for rendering components (badges, selects, etc.) instead of plain text. |
| `#label-{index}` | `{ item, index }` | Override the **label** portion of a specific item. |
| `#item-actions-{index}` | `{ item, index }` | Add action buttons alongside a specific item (e.g. an edit button). |
| `#header` | `{ object }` | Replace the default translation-header block (which renders the auto `CnTranslatedBadge`). Useful when consumer apps want a richer header surface above the items. |
| `#empty` | — | Custom empty state content. |
| `#default` | — | Append extra content after the data-driven items. |

## Usage

### Simple data-driven grid

The most common use case — pass an array of label-value pairs:

```vue
<CnDetailGrid :items="[
  { label: 'ID', value: item.id },
  { label: 'Name', value: item.name },
  { label: 'Created', value: new Date(item.created).toLocaleString() },
  { label: 'Status', value: item.status || '-' },
]" />
```

### Grid with a custom value (slot override)

Use `#item-{index}` to render a component instead of plain text for a specific item. The item at that index doesn't need a `value` — the slot replaces it entirely.

```vue
<CnDetailGrid :items="[
  { label: 'ID', value: item.id },
  { label: 'Status' },
  { label: 'Created', value: formatDate(item.created) },
]">
  <!-- Override the value of item at index 1 ("Status") -->
  <template #item-1>
    <CnStatusBadge :label="item.status" :color-map="statusColors" solid />
  </template>
</CnDetailGrid>
```

### Horizontal row layout

For compact key-value lists (e.g. additional metadata, settings summaries):

```vue
<CnDetailGrid
  layout="horizontal"
  :items="[
    { label: 'Database', value: 'PostgreSQL 15' },
    { label: 'Host', value: 'db.example.com' },
    { label: 'Port', value: '5432' },
  ]" />
```

### Fixed column count

Force a specific number of columns instead of responsive auto-fit:

```vue
<CnDetailGrid :columns="3" :items="items" />
```

### Without accent border

Disable the left primary-color border:

```vue
<CnDetailGrid :accent="false" :items="items" />
```

### Per-item action buttons

Add an edit or delete button next to a specific item:

```vue
<CnDetailGrid :items="[
  { label: 'Catalogus', value: selectedCatalogus?.label },
  { label: 'Register', value: selectedRegister?.label },
]">
  <template #item-actions-0>
    <NcButton @click="editCatalogus">
      <template #icon><Pencil :size="20" /></template>
    </NcButton>
  </template>
</CnDetailGrid>
```

### Dynamic items from object entries

Build items from an object at runtime:

```vue
<CnDetailGrid
  layout="horizontal"
  :items="Object.entries(metadata).map(([key, val]) => ({
    label: key,
    value: String(val),
  }))" />
```

### An item that links somewhere

Give an item an `href` and its value renders as a link. Use it for a value that
is a place you go to rather than a fact you read: a folder, a related record, a
file.

```vue
<CnDetailGrid :items="[
  { label: 'Folder', value: '4213', href: '/apps/files/?fileid=4213&opendetails=true' },
  { label: 'Owner', value: 'admin' },
]" />
```

The URL passes through the library's scheme guard first. A `javascript:`,
`data:` or protocol-relative URL is refused, and the item renders as plain text
instead: a link that is guaranteed to go nowhere reads as broken, so the value
is better shown without one.

## Computed items (`items[].compute`)

An item can declare `compute` instead of `value`. Its value is then derived from the `object` prop, so a page does not compute it by hand. The kinds are `duration` (between two date fields, in `minutes`, `hours`, `days` or `weeks`; without `to` it runs until now), `sum` and `count` over a related list, `map` (a label per value, with a `fallback`), `formula` (arithmetic over named fields) and `band` (the first band whose `min` the value reaches, bands listed high to low). An optional `formatter` from the app's formatter registry, with `formatterOptions`, formats the result. Missing inputs show the empty placeholder.

```json
[
  { "label": "Duration", "compute": { "kind": "duration", "from": "startedAt", "to": "endedAt", "unit": "minutes" } },
  { "label": "Total", "compute": { "kind": "sum", "of": "lines", "field": "amount" }, "formatter": "currency", "formatterOptions": { "currency": "EUR" } },
  { "label": "Status", "compute": { "kind": "map", "field": "status", "labels": { "done": "Finished" } } }
]
```

## Styling

The component uses Nextcloud CSS variables for theming:
- `--color-background-hover` — item background
- `--color-primary-element` — accent border color
- `--color-text-maxcontrast` — label text color
- `--color-main-text` — value text color

On screens narrower than 600px, the grid collapses to a single column and horizontal items stack vertically.

## Integration props (AD-18)

| Prop | Type | Default | Notes |
|---|---|---|---|
| `referenceContext` (`reference-context`) | Object \| null | `null` | Object context `{ register, schema, objectId }` forwarded to the integration single-entity widget rendered for items that declare a `referenceType`. Optional. |
