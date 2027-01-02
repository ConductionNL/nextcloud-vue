---
sidebar_position: 5
---

import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnDataTable.md'

# CnDataTable

Sortable data table with row selection, loading states, and schema-driven column generation. Supports dot notation for nested values (e.g., `address.city`).

**Wraps**: NcLoadingIcon, NcCheckboxRadioSwitch, CnCellRenderer

## Try it

<Playground component="CnDataTable" />

![CnDataTable showing sortable columns, checkboxes, and row action buttons](/img/screenshots/cn-data-table.png)

## Anatomy

```
+--+------+----------↑---------+----------+----------+---------+----------------+
|  | sel. |  Column A ▲        | Column B | Column C | Column D| Actions header |
+--+------+--------------------+----------+----------+---------+----------------+
|☐ | 👤   | Alice van den Berg | Dept     | email@.. | Active  |⋮               |
|☐ | 👤   | Bob Jansen         | Dept     | email@.. | Pending |⋮               |
|☐ | 👤   | Carol Smit         | Dept     | email@.. | Active  |⋮               |
+--+------+--------------------+----------+----------+---------+----------------+
   ↑  ↑          ↑                                      ↑       ↑
   |  avatar   cell value                            badge    row actions
   checkbox                                          renderer
```

| Region | Description |
|--------|-------------|
| **Select-all checkbox** | Checks/unchecks all rows on the current page |
| **Column headers** | A sortable header holds a sort button: a pale chevron while unsorted, a dark chevron pointing up (ascending) or down (descending) once sorted. Clicking cycles ascending, descending, no sort |
| **Avatar / icon** | Auto-generated from the row's name field via CnCellRenderer |
| **Cell value** | Type-aware rendering: email links, dates, booleans, status badges |
| **Row actions** | Per-row `⋮` menu — rendered via the `#row-actions` slot |
| **Actions header** | Slot above actions row — rendered via the `#actions-header` slot (only renders when row actions exist) |
| **Loading overlay** | Spinner centered over the table body while `loading` is true |
| **Empty state** | "No items found" message (or `#empty` slot) when rows array is empty |

## Usage

```vue
<CnDataTable
  :schema="schema"
  :rows="objects"
  :sort-key="sortKey"
  :sort-order="sortOrder"
  :selectable="true"
  :selected-ids="selected"
  @sort="onSort"
  @select="onSelect"
  @row-click="onRowClick">
  <template #row-actions="{ row }">
    <CnRowActions :actions="rowActions" :row="row" @action="onAction" />
  </template>
</CnDataTable>
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `schema` | Object | `null` | Schema object for auto-generating columns from its `properties` map |
| `columns` | Array | `[]` | Column definitions: `[{ key, label, sortable?, width?, align?, class?, cellClass?, grow?, formatter?, formatterOptions?, widget?, widgetProps?, aggregate?, firstOf? }]`. `align: 'right'` (or `'end'`) puts the column, header included, at the end of its cells. `firstOf` (a list of fields, dotted paths allowed) shows the first that holds a value: a quote line's own name, else its linked product's name, else its description. `formatter`/`widget`/`widgetProps` resolve against the app's `cnFormatters`/`cnCellWidgets` registries (provided by `CnAppRoot`); `formatterOptions` is passed as the formatter's fourth argument (e.g. `{ currency: 'USD' }` for the built-in `currency` formatter, or the `{ negative, zero, positive }` phrases for `conditionalPhrase`) — see [migrating-to-manifest → Column formatters / Column widgets](../migrating-to-manifest.md#column-formatters). `aggregate` (`{ register?, schema, op:"count", where }`) renders the cell as a count of related OpenRegister objects (one `_limit=0` request per row; `op:"max"` with `field` instead shows the highest `field` among them, one `_limit=1` request sorted descending, through the column's formatter, and `zeroLabel` or `—` when there is none; `op:"list"` with `field` shows the `field` of every related object in `sort` order joined by `separator` (default `, `), every row in one list request when `where` links through one `@self.<path>` key, at most `limit` (default 500) objects; `@self.<path>` in `where` interpolated per-row; `…` while loading, `—` on failure; `aggregate.zeroLabel` names a zero count, translated through `cnTranslate`; `{ endpoint, key, requiresApp? }` reads the values from the host app instead, one GET of `endpoint` with `keys[]` (each visible row's `key` field) answered by `{ available, values: { key: value } }`, a row it does not name counting 0; the column is not drawn while `requiresApp` is not installed or after the endpoint answers `available: false`) — see [migrating-to-manifest → Aggregate columns](../migrating-to-manifest.md#aggregate-columns). The `#column-{key}` scoped slot still overrides everything. |
| `rowIcon` | String \| Function | `null` | Optional leading icon at the start of every row. A static MDI icon name (PascalCase, e.g. `'FileDocumentOutline'`) applied to all rows, or `(row) => iconName` to vary it per row. Resolved through the shared `CnIcon` registry. Unset = no icon column. |
| `rowIconTone` | String | `'primary'` | The tone of the leading icon's tile in the board look: `primary`, `teal` or `neutral` (DqOrganisaties draws a teal tile). |
| `columnOverrides` | Object | `{}` | Per-column overrides applied on top of schema-generated columns; keyed by column key |
| `excludeColumns` | Array | `[]` | Column keys to hide when using schema auto-generation |
| `includeColumns` | Array | `null` | Whitelist of column keys to show; all others hidden (takes precedence over `excludeColumns`) |
| `rows` | Array | `[]` | Array of row data objects to display |
| `loading` | Boolean | `false` | Shows a loading spinner overlay while `true` |
| `loadingText` | String | `'Loading...'` | Accessible label for the loading spinner |
| `loadingPlaceholder` | String | `''` | Draw the loading state as `CnWidgetPlaceholder` rows of this shape (`rows`, `dated`, `marked`, `timed`, ...) instead of the spinner, so a list in a dashboard widget waits in the layout it loads into; `loadingText` stays for assistive technology. `CnObjectListWidget` passes `marked` when it has a `rowMark`, else `rows`. |
| `loadingRows` | Number | `null` | How many placeholder rows `loadingPlaceholder` draws; `null` fills the space. |
| `sortKey` | String | `null` | Currently sorted column key; controls the direction chevron. `null` means no column is actively sorted. |
| `sortOrder` | String | `'asc'` | Current sort direction — `'asc'`, `'desc'`, or `null` (no sort) |
| `sortKeys` | Array | `[]` | Ordered multi-column ("shift+click") sort key list, `[{ key, order }, …]` (0–3 entries). When non-empty it takes precedence over `sortKey`/`sortOrder`; a single-key list is single-sort's behavior unchanged. Shift+click a sortable header to append/cycle a secondary or tertiary key. A numbered priority badge marks each sorted column only when two or more rendered, sortable columns are sorted; a key whose column is not rendered or not sortable (such as a `_uuid` tie-break) still sorts, but is not counted or numbered, and `aria-sort` goes to the first sort key whose column is rendered and sortable. |
| `selectable` | Boolean | `false` | Enables the checkbox column for multi-row selection |
| `rowClickToView` | Boolean | `false` | When true, a row-body click emits `row-click` (for navigation) even while `selectable` — selection then happens only via the checkbox column ("click row = open, tick box = select") |
| `selectedIds` | Array | `[]` | Array of currently selected row IDs (controlled) |
| `rowKey` | String | `'id'` | Property name used as the unique row identifier |
| `emptyText` | String | `'No items found'` | Message shown when `rows` is empty and no `#empty` slot is provided |
| `lensReasonTexts` | Object \| null | `null` | App wording for an unavailable personal lens in self-fetch mode, keyed `<lens>.<reason>` or `<reason>`. When the response reports `@self.lenses.<lens>.available: false` (openregister#4514) the empty row says why instead of `emptyText`. |
| `rowClass` | Function | `null` | Callback `(row) => cssClass` to add dynamic CSS classes to rows |
| `cellClass` | Function | `null` | Callback `(row, col) => cssClass` to add dynamic CSS classes to individual data cells |
| `scrollable` | Boolean | `false` | Enables horizontal scrolling for wide tables |
| `selectAllLabel` | String | `'Select all rows'` | Accessible name (`aria-label`) for the select-all checkbox in the header row, so screen readers announce a named control (WCAG 4.1.2) |
| `selectRowLabel` | String \| Function | `'Select row'` | Accessible name (`aria-label`) for each per-row select checkbox, so screen readers announce a named control (WCAG 4.1.2). A function `(row) => string` names each row by its content, such as `(row) => t('myapp', 'Select {name}', { name: row.name })` |
| `rowCheck` | Object | `null` | A leading check column that completes a row from the table, apart from the selection column: `{ field, doneValue, titleKey? }`. A row is checked while `row[field] === doneValue`; each box is a 44 px button around a 22 px box with `role="checkbox"`, named `"Complete {title}"` / `"Reopen {title}"` (nl `"{title} afronden"` / `"{title} heropenen"`), operated by click, Space and Enter. It emits `row-check`; the table saves nothing, the host saves the row (board conduction/WidgetChrome, widget-chrome REQ-WCH-005). |
| `showUnread` | Boolean | `true` | Draw an unread record (`@self.unread`) in bold with the unread dot. Off, every row reads alike. CnIndexPage turns it off under the board look unless the page offers the Unread lens. |
| `rowTitle` | String | `'link'` | Board look only. `link` underlines the title column's title; `plain` draws it as 15px bold text without an underline over a 13px muted secondary line (the PqTickets board); `text` draws it as an ordinary 14px cell, weight 400, no underline (a log table such as DqZaakContact's contact moments). The row stays clickable. |
| `rowMark` | Function | `null` | `(row) => 'overdue'\|'soon'\|'ok'\|'muted'\|null`. A named row draws a 4px bar at the start of its first cell in that state's colour (`--cn-row-mark-overdue` error, `--cn-row-mark-soon` warning, `--cn-row-mark-ok` primary, `--cn-row-mark-muted` max-contrast text grey; `--cn-row-mark-width`, `--cn-row-mark-gap`, `--cn-row-mark-inset` size it). Decorative: write the state in the row's cells too. |
| `reorderable` | Boolean | `false` | Lets the reader drag rows into another order. A drop emits `row-move`; the host stores the order. |
| `rowGroups` | Object | `null` | Rows in sections by one field (manifest `config.rowGroups` on an index page): `{ field, source?: { url, path? }, groups?, keyField?, titleField?, descriptionField?, metaTemplate?, ungroupedTitle? }`. Each section opens with a head row that names the group from the record that describes it: from `groups`, or one GET of `source.url` (a Nextcloud path, read at `source.path`, default `results`), matched on `keyField` (default `id`). The head shows `titleField` (default `title`), `descriptionField` (default `description`) and a `metaTemplate` line filled from the record plus `{count}`, e.g. `"{count} zaaktypen · versie {version}"`. Sections follow the records' order, then groups no record describes (titled by their raw value), and rows without a value come last under `ungroupedTitle`. One `<tbody>`, so column widths stay aligned across sections. Off while `reorderable` is on. |
| `dateBuckets` | Object | `null` | Rows under date bucket headings (`config.dateBuckets` on an index page): `{ field, buckets: [{ key, label, before? }], noDateLabel? }`. A bucket ends `before` days after the start of today (`0`: before today, `7`: before the same day next week); a bucket without `before` takes everything later. Buckets keep the order given, rows keep their order inside a bucket, empty buckets are not shown, and rows without a usable date come last under `noDateLabel`. Example: `{ "field": "dueDate", "buckets": [{ "key": "overdue", "label": "Overdue", "before": 0 }, { "key": "week", "label": "This week", "before": 7 }, { "key": "later", "label": "Later" }] }`. Ignored when `rowGroups` is set, and off while `reorderable` is on. |
| `parentField` | String | `''` | The row field that names a row's parent row (manifest `config.parentField` on an index page). A child row is shown under its parent, indented by depth, and a parent has a toggle (`data-testid="cn-row-fold"`, `aria-expanded`) that folds its children. A child appears once; a parent that is not among the rows leaves its children as top rows. Inside `rowGroups` sections the nesting stays within each section. Off while `reorderable` is on. |
| `hideHeader` | Boolean | `false` | Hide the column-header row (`<thead>`). Useful for compact dashboard list widgets that want a plain bordered-row list without column labels. |
| `pinnedCount` | Number | `0` | How many data columns are pinned to the start of the table. They, and the selection and icon columns, stay in view when the table scrolls sideways. |
| `fixedLayout` | Boolean | `false` | Switch to `table-layout: fixed`, making each column's `width` authoritative instead of a hint the browser may override from cell content. Opt in when content would otherwise dictate the layout: a long unbreakable value (a PHP FQCN, a UUID) widens its own column under the default auto layout and can paint past the cell box into its neighbour, while a column left unsized soaks up all remaining width. Cells break long words rather than overflowing. Columns with no `width` share what is left, so size every column when you want exact control — percentages summing to 100 are the easiest to reason about. |
| `fitWidth` | Boolean | `false` | Fit the table to its container instead of growing past it. One column takes the room that is left and cuts its text with an ellipsis (the full value stays in the tooltip); every other column keeps its content on one line at its own width, so trailing columns stay visible in a narrow tile. The column that grows is the first with `grow: true`, else the one keyed `title` or `name`, else the first. `CnWidgetObjectTable` turns it on. |
| `stackOnPhone` | Boolean | `false` | On a phone-width screen (up to 600px) draw every row as a stacked block: one line per cell with its column name before the value, the header row hidden, buttons 44px tall. Wider screens keep the table. |
| `stackOnNarrow` | Boolean | `true` | When the table's own box is narrower than 600px, draw every row as a card: the column that names the row as its heading, the other cells as label and value lines, the selection box and row actions inside the card. It follows the container, not the screen, so a 480px split pane shows cards on a wide screen too. Measured with a ResizeObserver (class `cn-data-table--narrow`). `false` keeps the table; a `fitWidth` table keeps its fitted layout. |
| `rowIndicators` | Array | `[]` | State indicators the page declares for its rows. Each entry is `{ id, field, equals?, in?, after?, before?, icon, text, tooltip? }`: `field` is a dotted path on the row, the condition is `equals`, `in`, a date `after` or `before` a moment (`"now"` or an ISO date; a field without a readable date does not apply), or plain truthiness when none is given, `icon` is a CnIcon name, and `text` is the text alternative. An entry without `text` does not render, because an icon with no text is colour and shape alone (WCAG 2.2 SC 1.4.1). The page decides which indicators exist: a record cannot add one the page has not declared, and a page declaring none renders its rows exactly as before. |
| `framed` | Boolean | `false` | Frame a table that sits straight in a card, as the Pipelinq POS boards draw it: a 1px frame with an 8px radius, 18px outer cell insets and a rule under the head and every row but the last. Board look only; the Nextcloud look ignores it. |
| `rowIndicatorCap` | Number | `3` | How many declared indicators render on the row itself. The rest stay available from `indicatorsFor(row).overflow`, for the row menu. |
| `fillHeight` | Boolean | `false` | Fill the parent's height (a flex-column card / widget content area) so an optional `#footer` is pushed to the bottom instead of floating under a short list; the footer stays pinned via its sticky rule when the list overflows. No-op outside a height-constrained parent — opt-in so ordinary in-flow tables are unaffected. |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `sort` | `{ key, order }` | Emitted when a sortable column header is clicked. Cycles through `asc → desc → null`. When the user clears the sort, both `key` and `order` are `null`. |
| `select` | `ids[]` | Emitted when row selection changes; payload is the full updated selection array |
| `row-check` | `{ row, checked }` | Emitted when a row's `rowCheck` box is operated; `checked` is the state the user asks for. Never emits `row-click`. |
| `select-all` | `isSelectAll` | Emitted when the select-all checkbox is toggled |
| `row-move` | `({ row, from, to })` | Emitted when a row of a `reorderable` table is dropped on another place: the row and its old and new index. |
| `cell-edit` | `({ row, key, value })` | Emitted when a column with `inlineEdit: true` shows a text input in the row and its value was changed. The host saves it. |
| `row-aux-click` | `(row, event)` | Emitted on a row-body middle click (`auxclick`), under the same conditions as `row-click`, so a host can open the row in a new tab with [`openRowTarget`](../utilities/open-row-target.md). A middle click never reaches `row-click`, so a `row-click` listener that navigates keeps the current tab. |
| `row-click` | `(row, event)` | Emitted when a data row is clicked (not the checkbox). The second argument is the native click event, so a host can open the row in a new tab on a ctrl/cmd/shift click with [`openRowTarget`](../utilities/open-row-target.md); listeners that take only the row keep working. A middle click emits `row-aux-click` instead. **Only fires when `selectable` is `false`** (or `rowClickToView` is set) — when `selectable` is `true`, a deliberate click anywhere on a row toggles its selection (emitting `select`) instead — a text-selection drag is not treated as a click. |
| `row-context-menu` | `{ row, event }` | Emitted when a data row is right-clicked. The native `contextmenu` event is prevented, except on a row link (`rowClickRoute`) when nothing listens to this event, so the browser's link menu stays available. Used by CnIndexPage with the [`useContextMenu`](../utilities/composables/use-context-menu.md) composable to show a context menu at the cursor position. |
| `view-all` | `viewAllRoute` | Emitted when the built-in "View all" footer control is activated (before the router push, when there is a router). Lets a host outside a vue-router context react to the button variant. |

### Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `#column-{key}` | `{ row, value }` | Override the cell renderer for a specific column key |
| `#row-actions` | `{ row }` | Content for the last (actions) cell of each row — typically `CnRowActions` |
| `#row-detail` | `{ row }` | A full-width row under each data row, for what belongs to that row (CnObjectListWidget puts the row's child records here). Not draggable and not a drop target. |
| `#actions-header` | - | Content for the header above the actions cell — typically a button |
| `#empty` | — | Custom empty-state content shown when `rows` is empty |

## Sorting and filtering from the header

With a `schema`, every column backed by a stored property sorts, also an
object-form column without a `sortable` flag (`{ key: 'title', label: 'Title' }`).
Set `sortable: false` to switch one off. A computed column (`aggregate`) or a
widget column without a property behind it does not sort, because the server
cannot order on it. Without a schema, only `sortable: true` sorts.

Set `filterable` to give every column that can filter a filter button in its
header. `CnIndexPage` does this by default; turn it off for a page with
`config.headerFilters: false`, or for one column with `filterable: false`.

| Column | Panel | Query parameters |
|--------|-------|------------------|
| enum (with `x-enum-labels`), badge colour map | checkboxes | `key[]=a&key[]=b` |
| boolean | yes, no, any | `key=true` |
| number, date, date-time | from and to | `key[gte]`, `key[lte]` (date-time up to `T23:59:59`) |
| `$ref` or `fkResolve` | searchable list of the referenced objects | `key[]=<uuid>` |
| text | contains | `key[like]=term` |

A text, list or reference column can also offer "no value": set
`filterEmpty` to the label the checkbox shows, such as
`{ key: 'assignee', filterEmpty: t('myapp', 'Unassigned') }`. Checked, the
filter clears the column's own term or values and puts the facet sidebar's
missing-value marker on `key`, which the list sends as `key_isnull=true`; a
text column with the choice owns `key` as well as `key[like]`. The label is
shown as given, so pass it translated.

A dotted key such as `address.place` filters the field inside an object
property when the schema describes it, under the same dotted name
(`address.place[like]=zuid`); OpenRegister filters such a path. A column can
name the stored field its filter works on with `filterField`. That field
decides the panel and the parameters, and it gives a computed column
(`aggregate`) a filter, as long as the server stores the field it names.

An `aggregate` column with `aggregate.filterable: true` filters through its
related rows with OpenRegister's related-row filter. Its `where` must link
one field to `@self.id`. A count offers Any and Yes: Yes keeps the rows that
have a related row matching the other `where` entries
(`_related[case][requester][isFinalStatus]=false`). The server cannot ask for
"none", so there is no No. A `max` over `field` offers a date range, matching
the rows that have a related row whose `field` falls in it
(`_related[contactmoment][contact][startTime][gte]=…`).

A text filter matches on contains, case-insensitive, through OpenRegister's
`[like]` operator: "acme" finds "Acme B.V.". The term goes out as typed, URL
encoded; OpenRegister escapes `%`, `_` and `\` itself, so the library adds no
wildcards. The header filter owns `key[like]` only. An exact `key=value` from
the facet sidebar or a fixed filter keeps its meaning, and the header neither
shows nor clears it.

The host owns the state. Pass the active-filter map as `activeFilters`
(`{ paramKey: values[] }`, the map the facet sidebar writes) and handle
`column-filter`, which carries `{ key, params }` with every parameter the
column owns; an empty list clears one. `CnIndexPage` merges it into its
filters, fetches once and writes it into the route query. A reference panel
searches `/apps/openregister/api/objects/{register}/{schema}`, with the
register from the column (`widgetProps.register`, `x-external-register`) or
the `filterRegister` prop.

A page that filters through other fields than the rows' own (a named
source's search fields) passes them as `filterSchema`; the header filters
then read that schema instead of `schema`.

A table that holds every row and has no host to keep the state (a settings
table read from an app endpoint) sets `localHeaders`. The table then sorts
and filters the `rows` it was given in the browser, from its own headers,
with the same panels and chips. `sort` and `column-filter` still emit, and
`sortKey`, `sortKeys` and `activeFilters` are not read. Only the first sort
key orders the rows.

The active header filters show as removable chips above the table. A host
that lists them itself sets `filterChips` to false; `CnIndexPage` does so in
the board look, where its Active line shows them.

Every sortable header shows a chevron after its label: pale while the
column is unsorted, dark and pointing in the sort direction once it is
sorted. The label and chevron are one real button named by the column label,
and the header carries `aria-sort`, so a screen reader hears the column name
and its sort state. Enter sorts, Shift+Enter adds the column as a secondary
sort key.

A filterable header shows a 14px funnel right after the chevron, in the
muted text colour while no filter is set. It is a separate button, labelled
`Filter by {column}` (Dutch: `Filteren op {column}`), so opening the filter
never sorts the column. Active filters show as the funnel in the primary
colour with a dot, and as removable chips above the table. The panel is a
labelled dialog of native inputs; Escape closes it and focus returns to the
filter button.

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnDataTable.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnDataTable/CnDataTable.vue) and update automatically whenever the component changes.

<GeneratedRef />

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
- `rowClickRoute` — a function mapping a row to a vue-router route. Each such row renders a real `<a href>` in its first cell, stretched over the row, so hovering shows the URL, a plain or alt click routes in place, a ctrl/cmd/shift or middle click opens a new tab, and the row is reachable with Tab. The link is named by the first cell's text ("Open row" when that is empty or not plain text). There is no link on a `selectable` table without `rowClickToView`, where a row click selects. `CnWidgetObjectTable` rows inherit it. Trade-offs: cell text cannot be selected by dragging on a linked row, and a right-click on it shows the browser's link menu only when no host listens to `row-context-menu`.
- `hideHeader` — drop the column-label row for a compact list widget.
- `#footer` slot (`{ total, shown }`) — supply a custom footer link (e.g. "+ New"
  or an always-shown "View all") with its own handler; works outside a
  vue-router context.

## The column that names the row (`columns[].link`)

The first column names the row: it carries the row link, the title look and the unread, lock and indicator marks. `link: true` on another column moves all of that there, for a table that leads with something else (the DqTeamwachtrij board puts the waiting time first and links the case title in the second column).

```json
"columns": [{ "key": "waiting", "label": "Wacht" }, { "key": "title", "label": "Zaak", "link": true }]
```

## A passage with the term marked (`columns[].passage`)

`passage` names a row field holding a passage; it is drawn under the value in the secondary look, wrapping, with every occurrence of the row's `passageTerm` field marked (case insensitive). The search source uses it for a hit in a file's text (DqZoekresultaten). A row without a passage draws nothing.

```json
{ "key": "title", "secondary": "subtitle", "passage": "passage", "passageTerm": "passageTerm" }
```

## A second line in a cell (`columns[].secondary`)

`secondary` on a column draws a muted second line under the cell's value: a field key (`"number"`), a template with `{field}` placeholders (`"{number} · {requester.name}"`, dotted paths allowed), or a function of the row. A line that resolves to nothing is not drawn.

```json
{ "key": "title", "label": "Case", "secondary": "{number} · {requester.name}" }
```

`secondaryLabels` names a field's values on that line in words, `{ field: { value: label, "*": label } }`; the labels are i18n keys and `"*"` names any other value. A case type list reads "Meegeleverd · Woo" for a type the app shipped and "Eigen zaaktype · ..." for one an organisation made:

```json
{ "key": "title", "label": "Case type", "secondary": "{@self.owner} · {subject}", "secondaryLabels": { "@self.owner": { "__system__": "Shipped", "*": "Own case type" } } }
```

A label may hold `{n}`, the value itself, so a count reads in words: `{ "0": "No open cases", "1": "One open case", "*": "{n} open cases" }`.

`secondaryRefs` lets the line read records the row points at (`{ alias: { field, register, schema, counts } }`, read once per id, `{alias.name}`). An alias with `self: true` is the row itself: its `counts` count what points at the row, in one batched request over the visible rows, and a single template over references keeps `secondaryLabels`. Board DqCaseTypes reads "Meegeleverd · Omgevingsvergunning · 19 lopende zaken":

```json
{ "key": "title", "label": "Case type", "secondary": "{@self.owner} · {subject} · {own.openCases}",
  "secondaryLabels": { "@self.owner": { "__system__": "Shipped", "*": "Own case type" }, "own.openCases": { "0": "No open cases", "1": "One open case", "*": "{n} open cases" } },
  "secondaryRefs": { "own": { "self": true, "counts": { "openCases": { "register": "dossiq", "schema": "case", "where": { "caseType": "@self.id", "isFinalStatus": false } } } } } }
```

A placeholder can carry a format, the same ones a widget row template takes: `{startAt|date}` reads "5 okt", `{startAt|weekday}` reads "ma 5 okt", `{startAt|weekday:today}` reads "Vandaag, ma 5 okt" on today's date, `{startAt|time}` reads "08:45", and `{amount|currency:EUR}` writes an amount. An agenda column reads "Intake" over "Vandaag, ma 5 okt, 08:45":

```json
{ "key": "subject", "label": "Appointment", "secondary": "{startAt|weekday:today}, {startAt|time}" }
```

Theme hooks: `--cn-table-secondary-size` (0.9em), `--cn-table-secondary-color`.

## Show one field, sort on another (`columns[].valueField`)

A column sorts and filters on its `key`. With `valueField` its cell shows another row field instead, with that field's schema property (labels, enum, format), while the header keeps sorting on the key. A priority stored as a word sorts as high, low, normal, urgent; sorting on the stored order and showing the word reads right:

```json
{ "key": "priorityOrder", "valueField": "priority", "label": "Priority", "widget": "badge" }
```

## A link under the empty state (`emptyAction`)

`emptyAction: { label, route }` puts a link under the empty text, so an empty table says what to do next ("Add a lead"). `route` is a URL or a vue-router location (followed in the app's router; a ctrl/cmd click opens a new tab), and `label` goes through the host's translate. Without it, or without a label or route, the empty state is as before.

```json
{ "emptyText": "No open leads", "emptyAction": { "label": "Add a lead", "route": { "name": "lead-new" } } }
```

## Computed columns (`columns[].compute`)

A column with `compute` shows a value derived from the row, with the same kinds as a computed detail item (see `cn-detail-grid.md`): a duration, a sum or count over a related list, a label map, a formula or a severity band. A row whose inputs are missing shows an empty cell.

```json
{ "key": "severity", "label": "Severity", "compute": { "kind": "band", "field": "cvss", "bands": [{ "min": 9, "label": "Critical" }, { "min": 7, "label": "High" }, { "label": "Low" }] } }
```

## Days since a date (`columns[].daysSince`)

A column with `daysSince` names a date field of the row and shows the whole days from that date to now: a lead's days open, a ticket's days waiting. The count never goes below zero, and a row without a valid date shows an empty cell. The field may be a dotted path, so it reads through a linked object that the source extended inline (`source.extend`):

```json
{ "key": "daysOpen", "label": "Dagen open", "daysSince": "createdAt" }
{ "key": "inStage", "label": "Dagen in fase", "daysSince": "stage.enteredAt" }
```

A column without `daysSince` renders as before. A dotted `key` such as `client.name` already reads a field of a linked object the same way.

## A system date as a column (`@self.created`)

A column may name one of the object's system dates in OpenRegister's `@self` block as its key: `@self.created`, `@self.updated`, `@self.published` or `@self.depublished`. The cell reads the value from `@self` and renders it as a date-time, unless the column declares its own `type` or `format`.

```json
{ "key": "@self.created", "label": "Created" }
```

## Pill colours on a column (`columns[].colorMap`)

An enum column renders each value as a status pill. `colorMap` on the column maps the raw value to a pill tone, so the manifest colours the pills without touching the schema. The map is keyed on the raw enum value, not on the translated label, and it wins over the schema property's own `colorMap` or `x-color-map`. A value the map does not name, and a column without a map, keep the default grey pill.

```json
{ "key": "status", "label": "Status", "colorMap": { "new": "primary", "in_progress": "purple", "awaiting_customer": "warning", "resolved": "success", "converted": "teal" } }
```

The tones are `default`, `primary`, `success`, `warning`, `error`, `info`, `purple` and `teal`. See [CnStatusBadge](./cn-status-badge.md).

## Board look

Under the board look the table container is a white card (radius 12, no shadow), header cells are weight 600 on the hover ground, the first data cell is the title column (a 15px link with the `secondary` line under it) and the last column is headed by a visually hidden "Actions".

## Card notices

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `notices` | Array | `[]` | State banners drawn above the rows, such as a source that is down or a bulk move that was partly done: each a `notice` content (`{ variant, role?, layout?, title?, text, actions?, dismissible?, visibleWhen? }`, see [CnCardNotices](./cn-card-notices.md)). A notice shows only while its `visibleWhen` holds against the record. |

The `#notice` slot replaces the drawn notices with your own markup. A notice's action button emits `notice-action` (`entry, notice`) and closing a dismissible notice emits `notice-dismiss` (`notice`).
