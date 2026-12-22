import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnDashboardGrid.md'

# CnDashboardGrid

Low-level drag-and-drop grid layout engine powered by [GridStack](https://gridstackjs.com/). Manages widget placement, drag, and resize interactions and emits layout changes for persistence. Does **not** handle widget rendering — the parent provides content via the `#widget` scoped slot.

Used internally by `CnDashboardPage`. Only use this directly if you need fine-grained control over the grid without the full dashboard page shell.

**Requires**: `gridstack` (`^12.0.0 || ^13.0.0 || ^14.0.0`) as a **peer dependency** — install it yourself (`npm install gridstack@^14`) and import its stylesheet from that same copy (e.g. `import 'gridstack/dist/gridstack.min.css'`). nc-vue no longer bundles GridStack or its CSS: GridStack's JS drives layout through CSS custom properties (e.g. `--gs-column-width`) that only its own matching stylesheet reads, so the JS and CSS **must** come from the exact same installed version — a version mismatch is what previously made every grid item render at 0px width.

## Try it

<Playground component="CnDashboardGrid" />

## Usage

```vue
<CnDashboardGrid
  :layout="placements"
  :editable="isEditing"
  :columns="12"
  :cell-height="80"
  @layout-change="onLayoutChange">
  <template #widget="{ item }">
    <MyWidget :config="item" />
  </template>
</CnDashboardGrid>
```

```js
// Layout item shape
const placements = [
  { id: 1, gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3 },
  { id: 2, gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 3 },
]

function onLayoutChange(updated) {
  // updated is the full layout array with new x/y/w/h values
  saveLayout(updated)
}
```

### Props

| Prop | Type | Required | Default | Description |
|------|------|----------|---------|-------------|
| `layout` | Array | ✓ | — | Array of layout items: `{ id, gridX, gridY, gridWidth, gridHeight, sizeToContent?, minHeight?, ...extra }`. An item's `minHeight` (layout rows) replaces the grid's own for that item. |
| ↳ `item.sizeToContent` | Boolean \| Number | | `undefined` | **Per-item**: hand this row's height to its content instead of its authored `gridHeight` (`true`, or a number as a row maximum: GridStack sizes to content but never taller than N rows, so shorter content stays short and taller content is clipped at N; it is not a minimum). Use it for a widget that may decide at runtime it has nothing to show — a banner whose condition is false, a list that came back empty. Without it that widget still costs its whole row: the row is reserved from the layout before the component renders, and the engine positions items absolutely, so no CSS can reclaim the space. Leave it off for anything with a deliberate size (a map, a chart), where `gridHeight` should stay authoritative. |
| `editable` | Boolean | | `false` | Enables drag and resize interactions |
| `columns` | Number | | `12` | Number of grid columns |
| `cellHeight` | Number | | `80` | Cell height in pixels |
| `columnWeights` | Array | | `null` | Optional weights for the twelve-column grid's column groups, as `[{ span, weight }]` (e.g. three groups of 4 weighted 352/435/352). Applies only on the full twelve-column grid and not while editing; items on a side-column track are left alone. `null` keeps twelve equal shares. |
| `margin` | Number | | `12` | Gap between grid items in pixels |
| `marginBottom` | Number | | `null` | Margin under each item in pixels, in place of `margin` on that side only (CnDetailPage passes 8 in the board look, so stacked cards stand 20px apart) |
| `minWidth` | Number | | `2` | Minimum widget width in grid units |
| `minHeight` | Number | | `2` | Minimum widget height in grid units. A layout item's own `minHeight` replaces it for that item; the divider type registers `minHeight: 1`. |
| `keepStoredHeight` | Boolean | | `false` | Keep a stored placement that is shorter than `minHeight` at its own height: its `gridHeight` becomes its minimum, so a one-row heading stays one row instead of being drawn two rows tall. |
| `keepStoredHeight` | Boolean | | `false` | Keep a stored placement shorter than `minHeight` at its own height: its `gridHeight` becomes its minimum, so a one-row heading stays one row. `CnPageEditor` turns it on. |
| `columnOpts` | Object | | `null` | GridStack v12 responsive `columnOpts` bag; when set the grid reflows its column count across screen sizes. Build it with [getDashboardColumnOpts](../utilities/get-dashboard-column-opts.md). Default `null` = fixed `columns`. |
| `cellHeightCssVar` | String | | `null` | When set, `cellHeight` is mirrored into this CSS custom property on the document root at init (e.g. `--app-cell-height`). Default `null` = none. |
| `itemKey` | Function | | `null` | Optional `(item) => string\|number` to derive each item's render key; forces a re-render when an item changes in a way its `id` doesn't capture (e.g. style edits). Default `null` = key on `item.id`. |
| `keyboardRepositioning` | Boolean | | `true` | Makes grid items keyboard-operable: focusable in edit mode and repositionable/resizable with the arrow keys (WCAG 2.1 SC 2.1.1). See [Keyboard operation](#keyboard-operation-and-accessibility). |
| `itemLabel` | Function | | `null` | Optional `(item, index) => string` returning a grid item's accessible name; used verbatim. Default `null` = derived from the item (`title` → `name` → `label` → `widgetTitle` → `widgetId` → "Widget N"). |
| `activateOpensContextMenu` | Boolean | | `true` | Whether `Enter`/`Space` on a focused item also dispatches a bubbling `contextmenu` event from inside it, so right-click widget menus become keyboard-reachable without extra wiring. |
| `heightMemoryKey` | String | | `''` | Remember each size-to-content cell's settled height in the browser (localStorage) under this key, and start the cells at that height on the next visit, held there while their widgets load, so the cards under them do not move down in steps as the data arrives. Released once no held cell changed for 500 ms and none shows a loading indicator (at the latest 4 s after the grid is built); a cell whose content is now shorter then shrinks once. Used only for the same row split and viewport width; not in edit mode. Use one key per user, page and grid; [CnDashboardPage](./cn-dashboard-page.md) sets it for its grid sections. Default `''` = remember nothing. |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `layout-change` | `layout[]` | Emitted when any item is dragged, resized, or moved with the keyboard; payload is the full updated layout array |
| `item-activate` | `{ item, element, clientX, clientY }` | Emitted when the user presses `Enter` or `Space` on a focused grid item. The coordinates are anchored to the item's top-left corner so a consumer menu positions itself the same way it does for a right-click |

### Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `widget` | `{ item }` | Content to render inside each grid cell; `item` is the layout object |

## Keyboard operation and accessibility

GridStack's drag and resize gestures are pointer-only. CnDashboardGrid ships the
keyboard equivalent required by WCAG 2.1 SC 2.1.1, enabled by default:

- Every grid item is an ARIA `group` with an accessible name. In edit mode the
  name also carries the item's grid coordinates ("Revenue, column 5 of 12, row 1,
  4 columns wide, 2 rows tall") — without them a screen-reader user tabbing an
  edit-mode dashboard has no idea where anything sits.
- In edit mode (`editable` **and** `keyboardRepositioning`) each item is a tab
  stop with a visible focus ring, described by a shared, visually-hidden key map.
- Move and resize results are spoken through a polite live region.

With a grid item focused:

| Key | Action |
|-----|--------|
| `ArrowLeft` / `ArrowRight` | Move one column left / right |
| `ArrowUp` / `ArrowDown` | Move one row up / down |
| `Shift` + `ArrowLeft` / `ArrowRight` | Shrink / grow width by one column |
| `Shift` + `ArrowUp` / `ArrowDown` | Shrink / grow height by one row |
| `Home` / `End` | Jump to the first / last column of the current row |
| `Enter` / `Space` | Activate — emits `item-activate` and (by default) a synthetic `contextmenu` |

Keys are only honoured while the grid item element itself holds focus, so
buttons, inputs and menus rendered inside the `#widget` slot keep their own key
handling.

Every keyboard change is applied with `GridStack.update()` — the same engine call
drag and resize end in — so collision handling, the `layout-change` payload and
the consumer's persistence are identical for both input modes. There is
deliberately no second, keyboard-only update path.

### Wiring a widget menu to the keyboard

Consumers that open a per-widget menu on right-click get the keyboard path for
free: `Enter` dispatches a bubbling `contextmenu` from inside the item, anchored
to its top-left corner, exactly as browsers do for the `Menu` key. Prefer the
explicit event in new code:

```vue
<CnDashboardGrid
  :layout="placements"
  :editable="isEditing"
  :activate-opens-context-menu="false"
  @item-activate="({ item, clientX, clientY }) => openMenu(item, clientX, clientY)"
  @layout-change="onLayoutChange" />
```

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnDashboardGrid.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnDashboardGrid/CnDashboardGrid.vue) and update automatically whenever the component changes.

<GeneratedRef />

## `float`

`float` (default `true`) is GridStack's own setting: every item stays on the row it was placed on. `false` packs items upward, so a size-to-content cell that shrinks, or a widget that is not shown, closes its gap instead of leaving a band (CnDashboardPage `gridFloat`, manifest `config.gridFloat`). A `sizeToContent` cell lets its content take its own height, so it can shrink to it.


## Loading without layout shift

GridStack is built with its move animation off and turns it on two frames later, so on load every card is drawn at its own place instead of sliding in from the grid's top-left corner; a drag or a card that grows later still animates. With `heightMemoryKey` set, size-to-content cells also start at the height they settled at last time (see the prop). On the dossiq Dashboard (sandbox reference stack, warm) the two together took the cumulative layout shift from 0.69-0.77 to 0.009-0.024 and the first useful content from ~900 ms to ~720 ms.

## `fillHeight`

`fillHeight` (Boolean, default `false`) and `fillMinWidth` (Number, default `960`): in view mode, on a grid at least `fillMinWidth` px wide, the layout rows divide the height the host gives the grid instead of growing with the content, so the page around it does not scroll (LpVandaag). A row whose items all set `fitRows: true` takes its content's height; the other rows share what is left, and a cell scrolls what does not fit. Edit mode and a narrower grid keep GridStack's `cellHeight` rows.

## `sideColumn`

`sideColumn` (`{ width, from? }`, default `null`) draws a side column at a fixed width: layout items with `track: "side"` are `width` px wide from column `from` (8 by default), the card without its item margins, and items with `track: "main"` share what is left. An item without a track keeps the twelve shares, so a row of four tiles across the split stays four equal tiles. GridStack keeps its twelve columns underneath; only each item's left edge and width are drawn on the two scales. It applies on the full twelve-column grid and not while editing (CnDashboardPage `gridSideColumn`, manifest `config.gridSideColumn` or a view's `gridSideColumn`).