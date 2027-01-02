Basic table — columns with rows:

```vue
<CnDataTable
  :columns="[
    { key: 'name', label: 'Name', sortable: true },
    { key: 'status', label: 'Status' },
    { key: 'created', label: 'Created' },
  ]"
  :rows="[
    { id: 1, name: 'Invoice #001', status: 'open', created: '2024-01-10' },
    { id: 2, name: 'Invoice #002', status: 'paid', created: '2024-01-15' },
    { id: 3, name: 'Invoice #003', status: 'overdue', created: '2024-01-20' },
  ]"
  row-key="id" />
```

With selection and status badges via custom cell slot:

```vue
<template>
  <div>
    <p style="font-size: 13px; margin-bottom: 8px;">Selected IDs: {{ selectedIds.join(', ') || 'none' }}</p>
    <CnDataTable
      :columns="columns"
      :rows="rows"
      :selectable="true"
      :selected-ids="selectedIds"
      row-key="id"
      @select="selectedIds = $event">
      <template #column-status="{ value }">
        <CnStatusBadge :label="value" :color-map="{ open: 'primary', paid: 'success', overdue: 'error' }" />
      </template>
    </CnDataTable>
  </div>
</template>
<script>
export default {
  data() {
    return {
      selectedIds: [],
      columns: [
        { key: 'name', label: 'Name', sortable: true },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: 'Amount' },
      ],
      rows: [
        { id: 1, name: 'Invoice #001', status: 'open', amount: '€ 500' },
        { id: 2, name: 'Invoice #002', status: 'paid', amount: '€ 1.200' },
        { id: 3, name: 'Invoice #003', status: 'overdue', amount: '€ 750' },
      ],
    }
  },
}
</script>
```

Loading state:

```vue
<CnDataTable
  :columns="[
    { key: 'name', label: 'Name' },
    { key: 'status', label: 'Status' },
  ]"
  :rows="[]"
  :loading="true"
  loading-text="Fetching records…"
  row-key="id" />
```

Empty state:

```vue
<CnDataTable
  :columns="[
    { key: 'name', label: 'Name' },
    { key: 'status', label: 'Status' },
  ]"
  :rows="[]"
  row-key="id"
  empty-text="No records found. Add your first item to get started." />
```

Schema-driven — auto-generate columns from a JSON Schema:

```vue
<CnDataTable
  :schema="{
    properties: {
      name:   { type: 'string',  title: 'Name' },
      status: { type: 'string',  title: 'Status', enum: ['open', 'closed'] },
      amount: { type: 'number',  title: 'Amount' },
      active: { type: 'boolean', title: 'Active' },
    },
  }"
  :rows="[
    { id: 1, name: 'Item A', status: 'open',   amount: 100, active: true },
    { id: 2, name: 'Item B', status: 'closed', amount: 250, active: false },
  ]"
  row-key="id" />
```

Schema with `columnOverrides`, `excludeColumns`, and `includeColumns`:

```vue
<CnDataTable
  :schema="{
    properties: {
      name:        { type: 'string', title: 'Name' },
      description: { type: 'string', title: 'Description' },
      status:      { type: 'string', title: 'Status' },
      amount:      { type: 'number', title: 'Amount' },
    },
  }"
  :exclude-columns="['description']"
  :include-columns="['name', 'status', 'amount']"
  :column-overrides="{ status: { width: '160px' }, amount: { label: 'Total (€)' } }"
  :rows="[
    { id: 1, name: 'Alpha', status: 'open',   amount: 400 },
    { id: 2, name: 'Beta',  status: 'closed', amount: 820 },
  ]"
  row-key="id" />
```

Sorted table — controlled `sortKey` / `sortOrder`, `selectedIds`, `rowClass`, `cellClass`:

```vue
<template>
  <CnDataTable
    :columns="[
      { key: 'name',   label: 'Name',   sortable: true },
      { key: 'status', label: 'Status', sortable: true },
      { key: 'amount', label: 'Amount', sortable: true },
    ]"
    :rows="rows"
    :sort-key="sortKey"
    :sort-order="sortOrder"
    :selectable="true"
    :selected-ids="selectedIds"
    :row-class="r => r.status === 'overdue' ? 'cn-row--danger' : ''"
    :cell-class="(r, col) => col.key === 'amount' ? 'cn-cell--mono' : ''"
    :scrollable="true"
    row-key="id"
    @sort="onSort"
    @select="selectedIds = $event">
    <template #actions-header>
      <span style="font-size: 12px; color: var(--color-text-maxcontrast);">Actions</span>
    </template>
    <template #row-actions="{ row }">
      <NcButton type="tertiary" @click="edit(row)">Edit</NcButton>
    </template>
  </CnDataTable>
</template>
<script>
import { NcButton } from '@nextcloud/vue'
export default {
  components: { NcButton },
  data() {
    return {
      sortKey: 'name',
      sortOrder: 'asc',
      selectedIds: [],
      rows: [
        { id: 1, name: 'Alpha', status: 'open',    amount: 300 },
        { id: 2, name: 'Beta',  status: 'overdue', amount: 750 },
        { id: 3, name: 'Gamma', status: 'paid',    amount: 120 },
      ],
    }
  },
  methods: {
    onSort({ key, order }) { this.sortKey = key; this.sortOrder = order },
    edit(row) { alert('Edit ' + row.name) },
  },
}
</script>
```

## Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `stackOnPhone` | Boolean | `false` | Under 600px draw every row as a stacked block, one line per cell with its column name; wider screens keep the table. |
| `stackOnNarrow` | Boolean | `true` | When the table's own box is under 600px, draw every row as a card (naming cell as heading, other cells as label and value lines, selection and row actions inside); follows the container, not the screen. `false` keeps the table; a `fitWidth` table keeps its fitted layout. |
| `schema` | Object | `null` | JSON Schema with `properties` — enables schema-driven column generation |
| `columnOverrides` | Object | `{}` | Per-key column overrides when using `schema` mode: `{ key: { width, label, sortable, … } }` |
| `excludeColumns` | Array | `[]` | Column keys to exclude in schema mode |
| `includeColumns` | Array | `null` | Column keys to include (whitelist) in schema mode |
| `sortKey` | String | `null` | Currently active sort column key (controlled) |
| `sortOrder` | String | `'asc'` | Current sort direction: `'asc'` or `'desc'` |
| `sortKeys` | Array | `[]` | Ordered multi-column ("shift+click") sort key list, `[{ key, order }, …]` (0–3 entries); takes precedence over `sortKey`/`sortOrder` when non-empty. Priority badges show only when two or more rendered, sortable columns are sorted; a key whose column is not rendered or not sortable (such as a `_uuid` tie-break) still sorts, but is not counted or numbered, and `aria-sort` goes to the first sort key whose column is rendered and sortable |
| `selectedIds` | Array | `[]` | Array of selected row IDs (controlled) |
| `rowClass` | Function | `null` | `(row) => string` — CSS class(es) applied to each `<tr>` |
| `rowCheck` | Object | `null` | A leading check column that completes a row from the table, apart from the selection column: `{ field, doneValue, titleKey? }`. A row is checked while `row[field] === doneValue`; each box is a 44 px button around a 22 px box with `role="checkbox"`, named `"Complete {title}"` / `"Reopen {title}"` (nl `"{title} afronden"` / `"{title} heropenen"`), operated by click, Space and Enter. It emits `row-check`; the table saves nothing, the host saves the row (board conduction/WidgetChrome, widget-chrome REQ-WCH-005). |
| `rowMark` | Function | `null` | `(row) => 'overdue' \| 'soon' \| 'ok' \| null`: a named row draws a 4px bar at its start in that state's colour (`--cn-row-mark-overdue`, `--cn-row-mark-soon`, `--cn-row-mark-ok`). Decorative only: the state must also be readable in the row's cells. |
| `rowGroups` | Object | `null` | Show the rows in sections by one field, each opened by a head row that names the group: `{ field, source?: { url, path? }, groups?, keyField?, titleField?, descriptionField?, metaTemplate?, ungroupedTitle? }`. Sections follow the order of the group records; rows without a value come last under `ungroupedTitle`. |
| `dateBuckets` | Object | `null` | Show the rows under date bucket headings such as Overdue, This week and Later: `{ field, buckets: [{ key, label, before? }], noDateLabel? }`. A bucket ends `before` days after the start of today (0: before today); one without `before` takes the rest, and rows without a usable date come last under `noDateLabel`. Ignored when `rowGroups` is set or the table is `reorderable`. |
| `parentField` | String | `''` | The row field that names a row's parent row. A child row is shown under its parent, indented, and a parent has a toggle that folds its children; a parent that is not among the rows leaves its children as top rows. Works inside `rowGroups` sections. |
| `rowClickToView` | Boolean | `false` | Emit `row-click` on a row-body click even while `selectable` (selection then via the checkbox column only) |
| `cellClass` | Function | `null` | `(row, col) => string` — CSS class(es) applied to each `<td>` |
| `scrollable` | Boolean | `false` | Constrain height and make the table vertically scrollable |
| `loadingText` | String | `'Loading…'` | Text shown below the spinner during loading |
| `loadingPlaceholder` | String | `''` | Draw the loading state as `CnWidgetPlaceholder` rows of this shape (`rows`, `dated`, `marked`, `timed`, ...) instead of the spinner. Empty keeps the spinner. |
| `loadingRows` | Number \| null | `null` | How many placeholder rows `loadingPlaceholder` draws; `null` fills the space. |
| `rowIcon` | String \| Function \| Object | `null` | Optional leading icon for every row: a static MDI name applied to all rows, `(row) => iconName` to vary it per row, or `{ field, icons, tones?, icon? }` to pick the icon (`icons[value]`, else `icon`) and its tile tone (`tones[value]`, else `rowIconTone`) by a field of the row, as a manifest can declare (resolved via the CnIcon registry). Unset = no icon column. |
| `rowIconTone` | String | `'primary'` | The tone of the leading icon's tile in the board look: `primary`, `teal`, `neutral` or `warning` (DqOrganisaties draws a teal tile). |
| `rowIndicators` | Array | `[]` | State indicators the page declares for its rows: `{ id, field, equals?, in?, icon, text, tooltip? }`. The condition is `equals`, `in`, or plain truthiness when neither is given. `text` is required, so an indicator is never colour and shape alone. The page declares which indicators exist; a record cannot add one it has not declared. |
| `rowIndicatorCap` | Number | `3` | How many declared indicators render on the row before the rest move into the row menu, reachable as `indicatorsFor(row).overflow`. |
| `selectAllLabel` | String | `'Select all rows'` | Accessible name (`aria-label`) for the header select-all checkbox, so screen readers announce a named control (WCAG 4.1.2) |
| `selectRowLabel` | String \| Function | `'Select row'` | Accessible name (`aria-label`) for each per-row select checkbox, so screen readers announce a named control (WCAG 4.1.2). A function `(row) => string` names each row by its content, such as `(row) => t('myapp', 'Select {name}', { name: row.name })` |
| `showUnread` | Boolean | `true` | Draw an unread record (`@self.unread`) in bold with the unread dot. Off, every row reads alike. CnIndexPage turns it off under the board look unless the page offers the Unread lens. |
| `columns[].template` | String | | The cell reads a line built from the row's fields, such as `Shift {floatAt|date}, {drawer}` (`fillTemplate` formats), in the host's translation, instead of the column's own field. An empty field drops out with its separator. |
| `rowTitle` | String | `'link'` | Board look only: how the title column draws its title. `link` underlines the title (not its secondary line). `plain` draws it as 15px bold text without an underline over a 13px muted secondary line, as the PqTickets board does; the row stays clickable. The Nextcloud look ignores it. |
| `reorderable` | Boolean | `false` | Lets the reader drag rows into another order; a drop emits `row-move` with `{ row, from, to }` |
| `hideHeader` | Boolean | `false` | Hide the column-header row (`<thead>`) — for compact dashboard list widgets that want a plain bordered-row list without column labels |
| `pinnedCount` | Number | `0` | How many data columns are pinned to the start of the table. They, and the selection and icon columns, stay in view when the table scrolls sideways |
| `fixedLayout` | Boolean | `false` | Switch to `table-layout: fixed` so each column's `width` is authoritative rather than a hint the browser may override from cell content. Long unbreakable values (a PHP FQCN, a UUID) then wrap inside their cell instead of widening the column or painting past it, and no single unsized column soaks up all remaining width. Size every column when using it — percentages summing to 100 are easiest to reason about |
| `fitWidth` | Boolean | `false` | Fit the table to its container instead of growing past it: one column (a column's `grow: true`, else `title`, else `name`, else the first) takes the room that is left and ends in an ellipsis, and every other column keeps its content on one line, so trailing columns stay visible in a narrow tile. `CnWidgetObjectTable` turns it on |
| `fillHeight` | Boolean | `false` | Fill the parent's height (a flex-column card / widget content area) so an optional `#footer` is pushed to the bottom instead of floating under a short list; the footer stays pinned via its sticky rule when the list overflows. No-op outside a height-constrained parent — opt-in |
| `filterable` | Boolean | `false` | Show a filter button in every header whose column can filter: enum, boolean, text, number, date and reference columns backed by a schema property. A column opts out with `filterable: false`. Applying a filter emits `column-filter`; the host owns the state and passes it back as `activeFilters`. `CnIndexPage` turns it on by default. |
| `activeFilters` | Object | `{}` | The active filter map, `{ paramKey: values[] }`: the same map the facet sidebar writes, so a header filter and a sidebar filter on one field show the same state. |
| `localHeaders` (`local-headers`) | Boolean | `false` | Sort and filter the `rows` the table holds from its own headers, in the browser: for a table that holds every row (a settings table read from an app endpoint) and has no host keeping the state. `sort` and `column-filter` still emit; `sortKey`, `sortKeys` and `activeFilters` are not read. |
| `framed` | Boolean | `false` | Frame a table that sits straight in a card, as the Pipelinq POS boards draw it: a 1px frame with an 8px radius, 18px outer cell insets and a rule under the head and every row but the last. Board look only; the Nextcloud look ignores it. |
| `filterSchema` | Object | `null` | The schema the header filters read instead of `schema`, for a page that filters through other fields than the rows' own (a named source's search fields). Null: the header filters read `schema`. |
| `filterChips` | Boolean | `true` | Draw the active header filters as removable chips above the table. A host that lists them itself (the index page's board Active line) turns this off, so a filter is not shown twice. |
| `filterRegister` | String | `''` | Register slug a reference column's filter searches in when the column names none. |
| `lensReasonTexts` | Object \| null | `null` | App wording for an unavailable personal lens in self-fetch mode, keyed `<lens>.<reason>` or `<reason>`. Without it the library's text is used (see below). |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `column-{key}` | `{ row, value }` | Override rendering for a specific column cell |
| `row-actions` | `{ row }` | Action buttons rendered in a trailing actions column |
| `actions-header` | — | Content shown in the header cell of the actions column |
| `empty` | — | Custom empty-state content (replaces `emptyText`) |
| `footer` | `{ total, shown }` | Custom footer link/content (e.g. a "+ New" create action or an always-shown "View all"). Renders with its own click handler. When omitted, the built-in "View all" control is used for a `limit`-ed subset: a real `<a :href>` where the router resolves `viewAllRoute`, and a `<button type="button">` emitting `view-all` outside a vue-router context, so it always carries a link or button role and stays keyboard reachable |

## Card / widget mode (folded from CnTableWidget)

CnDataTable is now the single table component — the deprecated `CnTableWidget`'s
features are folded in here as opt-in props (bare-table usage is unchanged):

- `title` — render a card header (title + total-count badge) above the table.
- `borderless` — drop the container's card chrome so the table sits flush inside
  a parent card (e.g. a `CnWidgetWrapper` dashboard slot).
- `limit` — show only the first N rows; with `viewAllRoute` a "View all" footer appears.
- `pageSize` — rows per page: one page of the rows the table holds, with the board's pager under them ("4 of 7", the page buttons, Next) once there is more than one page (DqCatalogus). 0 (the default) shows every row, or the first `limit`.
- `viewAllRoute` / `viewAllLabel` — the footer control's route and label. It renders
  as a real `<a :href>` when the router resolves the route, and as a
  `<button type="button">` (emitting `view-all`) otherwise, so it always has a
  link or button role and is keyboard reachable.
- `register` + `schemaId` — self-fetch rows from OpenRegister when no `rows` are passed.
- `fetchParams` — extra query params for the self-fetch (a resolved filter map,
  `_order[field]` ordering, `_limit`); changing it re-triggers the fetch. Used by
  `CnWidgetObjectTable`'s declarative `source`.
- When the self-fetch asked for a personal lens (a "Recently opened" tile with
  `source.filter._recent: true`) and the response reports it unavailable
  (`@self.lenses.recent.available: false`, openregister#4514), the empty row
  says why instead of `emptyText`: "This server does not keep track of what you
  open." (`audit-trail-disabled`), "Log in to see what you opened recently."
  (`anonymous`) or "Your recent items are not available right now."
  (`read-history-unavailable`). `lensReasonTexts` replaces the wording; no
  report, an available lens or an unknown reason keeps `emptyText`.
- `rowClickRoute` — a function mapping a row to a vue-router route. Each such row renders a real `<a href>` in its first cell, stretched over the row, so hovering shows the URL, a plain or alt click routes in place, a ctrl/cmd/shift or middle click opens a new tab, and the row is reachable with Tab. The link is named by the first cell's text ("Open row" when that is empty or not plain text). There is no link on a `selectable` table without `rowClickToView`, where a row click selects. `CnWidgetObjectTable` rows inherit it. Trade-offs: cell text cannot be selected by dragging on a linked row, and a right-click on it shows the browser's link menu only when no host listens to `row-context-menu`.
- `hideHeader` — drop the column-label row for a compact list widget.
- `#footer` slot — supply a custom footer link (e.g. "+ New" or an always-shown
  "View all") with its own handler; works outside a vue-router context.

For a compact "name + trailing status" list widget (à la a dashboard panel),
combine `hideHeader` + `borderless` with the reusable cell utilities on each
column's `cellClass`: `cn-cell--strong` (name), `cn-cell--muted cn-cell--end`
(right-aligned muted status).

## Cell utilities (`cellClass`)

| Class | Effect |
|---|---|
| `cn-cell--strong` | Heavier font weight — for the row's primary identifier |
| `cn-cell--muted` | Secondary text colour |
| `cn-cell--end` | Right-aligned, no wrap — for numbers and trailing status |
| `cn-cell--truncate` | One line with a trailing ellipsis; the full value stays reachable through the cell's `title` tooltip |

Reach for `cn-cell--truncate` when a value is a single long unbreakable token — a
URL, a fully-qualified class name. Wrapping such a value breaks it mid-token
across several lines and makes every row that tall, so clipping reads better.
Pair it with `fixedLayout`, which is what gives the column a width to clip
against. Note that only some hosts forward that prop from a manifest: a
`type: 'logs'` page passes `config.fixedLayout` straight through, while
`CnIndexPage` accepts the key and ignores it, leaving the class to truncate
against the browser's own auto layout.

## Cell pills (`col.pills`)

A column can put a pill beside a cell's value when a condition holds on the row:
`pills: [{ field: 'indicatieGeheim', equals: true, label: 'Data protection', variant: 'warning' }]`
draws "*****4054 Geheimhouding" for a protected resident (DqContacten). The condition is
the row-indicator grammar (`equals`, `in`, a date `after`/`before`, a number `lt`/`gt`, or
truthiness), the label goes through the host translation, and `variant` is a
`CnStatusBadge` variant (`default` when left out).

## Value by rule (`col.valueWhen`)

`valueWhen: [{ when, value }]` names what a cell holds by the row's fields: the first rule whose `when` holds (a condition `{ field, op?, value }` or a list of them, the `rowClass` grammar with `@now` and `@today`) gives the cell's value, drawn as any value; no rule holding leaves the stored value. PtMededelingenActies draws a published notice whose window runs as "Nu zichtbaar":

```json
{ "key": "status", "widget": "badge", "valueWhen": [
  { "when": [{ "field": "status", "value": "published" }, { "field": "startsAt", "op": "lte", "value": "@now" }, { "field": "endsAt", "op": "gte", "value": "@now" }], "value": "visible" }
] }
```

A list field on a `secondary` line names each value through `secondaryLabels` and reads as a list in the page's language: `{surfaces}` on `['site', 'portal']` with `{ surfaces: { site: "website", portal: "Mijn Zuiddrecht" } }` reads "website en Mijn Zuiddrecht".

## Card notices

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `notices` | Array | `[]` | State banners drawn above the rows, such as a source that is down or a bulk move that was partly done: each a `notice` content (`{ variant, role?, layout?, title?, text, actions?, dismissible?, visibleWhen? }`, see [CnCardNotices](../../../docs/components/cn-card-notices.md)). A notice shows only while its `visibleWhen` holds against the record. |

The `#notice` slot replaces the drawn notices with your own markup. A notice's action button emits `notice-action` (`entry, notice`) and closing a dismissible notice emits `notice-dismiss` (`notice`).

## A link under the empty state

`emptyAction: { label, route }` draws a link under the empty state: `route` is a URL or a vue-router location (followed in the app router), and `label` goes through the host's translate. Null, the default, leaves the empty state as before.

```js static
{ emptyAction: { label: 'Add a lead', route: { name: 'lead-new' } } }
```
