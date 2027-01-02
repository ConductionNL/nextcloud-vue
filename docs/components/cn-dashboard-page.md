import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnDashboardPage.md'

# CnDashboardPage

Top-level dashboard page component — the dashboard equivalent of `CnIndexPage`. Assembles a complete dashboard from a `widgets` definition array and a `layout` array. Supports custom widgets via scoped slots, Nextcloud Dashboard API widgets, tile widgets, and an optional drag-and-drop edit mode.

**Wraps**: CnDashboardGrid, CnWidgetWrapper, CnWidgetRenderer, CnTileWidget

## Try it

<Playground component="CnDashboardPage" />

## Widget types

| Type | How to use |
|------|-----------|
| **Tile** | Widget def has `type: 'tile'` — renders as a quick-access link tile |
| **Custom** | Provide a `#widget-{widgetId}` scoped slot (escape hatch — beats every built-in branch when a slot exists) |
| **Chart** | Widget def has `type: 'chart'` — declarative apexcharts mount via `CnChartWidget`; chart inputs ride `widgetDef.props` |
| **NC Dashboard API** | Widget def has `itemApiVersions` — auto-rendered via `CnWidgetRenderer` |

The dispatcher resolves widgets in that order. The custom-slot branch beats the chart branch so apps that need bespoke apexcharts behaviour outside the manifest contract can fall back to `#widget-{id}` without losing the rest of the manifest.

### How `content` reaches a registry widget

A widget resolved through the registry (`cnRegistry`, the dashboard catalog or a built-in) gets its whole `content` as the `content` prop. Of the individual content keys, it gets only the ones its renderer declares as props, so a key the widget does not know can never land on its root component and override what the widget computes there. A widget that declares neither the key nor `content` would not see it at all, so outside production the page warns once per widget type and key in that case.

A renderer with `inheritAttrs: false` forwards its attributes itself and keeps receiving every key. For a custom widget, read the configuration from `content`, or declare a key as a prop to receive it directly.

### Chart widget

```js
const WIDGETS = [{
  id: 'sla-trend',
  title: 'SLA trend',
  type: 'chart',
  props: {
    chartKind: 'line',                   // line | bar | donut | area | pie | radialBar
    series: [{ name: 'SLA %', data: [82, 88, 91, 93] }],
    categories: ['Q1', 'Q2', 'Q3', 'Q4'],
    options: { stroke: { width: 3 } },   // deep-merged with CnChartWidget defaults
    height: 280,
    // Reserved for a future cycle — not read at render time today:
    // dataSource: { url: '/index.php/apps/myapp/api/charts/sla' }
    // dataSource: { register: 'cases', schema: 'case', groupBy: 'caseType', aggregate: 'count' }
  },
}]
```

Forwarded `props` keys (everything else is ignored): `chartKind` (→ `type`), `series`, `categories`, `labels`, `options`, `colors`, `toolbar`, `legend`, `height`, `width`, `unavailableLabel`.

### An integration from a leaf built on another Vue major

An `integration` widget whose provider is registered with `renderMode: 'mount'` renders through a [CnLeafMountHost](./cn-leaf-mount-host.md) instead of the provider's SFC. The dashboard calls `mount(el, props)` with `{ register, schema, objectId, surface, integrationContext }` (surface `app-dashboard` or `user-dashboard`) when the widget enters the grid, and `unmount(el)` when it is removed or the page is torn down. A throwing `mount` shows an inline error in that widget only. See the [integration registry guide](../integrations/registry.md#two-render-modes).

### While a widget loads

Each widget waits in its own shape: the page passes the widget's placeholder (`rows`, `lines`, `block`, `tiles`, `counter` or `heading`) to its `CnWidgetWrapper` with `loading` on, until the widget's renderer emits `loaded`. A renderer that does not emit `loaded` shows its content with the first render. A conditional widget whose `visibleWhen` has no verdict yet waits in the same shape, not behind "Loading…". The shape comes from the manifest widget's `placeholder`, else its registry type, else `rows` (see `resolveWidgetPlaceholder`).

For an app's own widget type, declare the shape once on the registration, not on every manifest widget:

```js
registerDashboardWidget('case-queue', { renderer: CaseQueue, placeholder: 'rows' })
```

A renderer that fetches emits `loaded` once, when its first load settles, also on an error (the `widgetLoaded` mixin does this from the renderer's own `loading` flag). The page has one visually hidden status line: "Widgets are loading" once, "All widgets loaded" once, then empty, at most one change every 2 seconds. No widget announces its own loading.

## Usage

```vue
<template>
  <CnDashboardPage
    title="Dashboard"
    :widgets="WIDGETS"
    :layout="layout"
    :loading="loading"
    :allow-edit="true"
    @layout-change="saveLayout"
    @edit-toggle="onEditToggle">

    <!-- Custom widgets -->
    <template #widget-kpis="{ item }">
      <CnKpiGrid :items="kpiData" />
    </template>

    <template #widget-cases-chart="{ item }">
      <CnChartWidget type="pie" :series="chartSeries" :labels="chartLabels" />
    </template>

    <!-- Per-widget header actions -->
    <template #widget-kpis-actions="{ item }">
      <NcButton type="tertiary" @click="refreshKpis">Refresh</NcButton>
    </template>

    <template #header-actions>
      <NcButton @click="addWidget">Add widget</NcButton>
    </template>
  </CnDashboardPage>
</template>

<script>
const WIDGETS = [
  { id: 'kpis', title: 'Key Metrics', type: 'custom' },
  { id: 'cases-chart', title: 'Cases by status', type: 'custom', iconClass: 'icon-chart' },
]

const DEFAULT_LAYOUT = [
  { id: 1, widgetId: 'kpis', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2, showTitle: false },
  { id: 2, widgetId: 'cases-chart', gridX: 0, gridY: 2, gridWidth: 6, gridHeight: 4 },
]
</script>
```

Use the `useDashboardView` composable to manage widget state and layout persistence:

```js
import { useDashboardView } from '@conduction/nextcloud-vue'

const { widgets, layout, loading, onLayoutChange } = useDashboardView({
  widgets: WIDGETS,
  defaultLayout: DEFAULT_LAYOUT,
  loadLayout: () => loadFromConfig('dashboard_layout'),
  saveLayout: (l) => saveToConfig('dashboard_layout', l),
})
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `''` | Page title |
| `description` | String | `''` | Description shown below the title |
| `breadcrumb` | Object \| Array | `null` | A breadcrumb under the title (manifest `config.breadcrumb`): one crumb `{ label, route?, params?, href?, icon?, separator? }` or a list; the title follows as the current crumb. Drawn as the detail header's breadcrumb row. |
| `headerMeta` | String | `''` | A note after the breadcrumb and a middle dot (manifest `config.headerMeta`). |
| `widgets` | Array | `[]` | Widget definition objects (see Widget definition below) |
| `layout` | Array | `[]` | Grid placement objects (see Layout item below) |
| `loading` | Boolean | `false` | Show loading spinner instead of the grid |
| `download` | Boolean | `false` | A "Download" button in the header that saves the page's figures as CSV (see *Downloading the figures*) |
| `downloadName` | String | `''` | File name of the download before `-<yyyy-mm-dd>.csv`; `dashboard` when empty |
| `allowEdit` | Boolean | `false` | Show the Edit/Done toggle button |
| `columns` | Number | `12` | Number of grid columns |
| `columnOpts` | Object \| null | unset | GridStack `columnOpts` for the grid's responsive columns. Unset: one column in reading order below 640px of window width (the phone reflow). Pass your own bag to replace it, or `null` for fixed columns at every size. |
| `responsive` | Boolean | `true` | Whether the grid reflows to one column at phone width. `false` keeps the fixed columns (manifest: `config.responsive: false`). Ignored when `columnOpts` is passed. |
| `cellHeight` | Number | `80` | Grid cell height in pixels |
| `gridMargin` | Number | `12` | Gap between grid items in pixels |
| `editLabel` | String | `'Edit'` | Label for the edit button. A manifest label goes through the app's translate ("Edit layout" reads "Indeling aanpassen" where the app has it), as does `doneLabel`. |
| `doneLabel` | String | `'Done'` | Label for the done button |
| `emptyLabel` | String | `'No widgets configured'` | Empty state message |
| `unavailableLabel` | String | `'Widget not available'` | Fallback for unknown widget IDs |
| `headerActions` | Array | `[]` | Declarative header actions (manifest `config.headerActions`) rendered as buttons through `CnActionButtons`. An entry with `href` is a link button, never dispatched: an absolute `http(s)`, `mailto:`, `tel:` or `//host/...` URL as written, an instance path through `generateUrl()`, in a new tab with `target: "_blank"`. On a dashboard the `href` may carry `@workspace.<key>` tokens, filled URL-encoded from the page filters, so a download asks for what the page shows (`/apps/dossiq/api/report?format=csv&from=@workspace.dateFrom`) — see [CnIndexPage](./cn-index-page.md#header-actions-that-are-links-href). An entry with `placement: "description"` ends the description line as a link, after a middle dot, instead of drawing as a header button (DqSupervisionPlan: "… · [Jaar \| Kwartaal] · Categorieën en capaciteit instellen"); its `visibleWhen` still applies. |
| `headerActionsViewport` | String | `''` | `"wide"` keeps the header actions and the buildiq square off a phone (under 640px, the breakpoint a widget's `viewport` uses), `"narrow"` off a wider window. Empty draws them everywhere. Off their viewport the header actions, and Arrange page, are items of the page's Actions menu (when it draws one), and the auto-refresh button stays off when that menu has Refresh: PqMobiel's My work header holds the title and one Actions button. |
| `dateRange` | Object | `null` | Optional date-range header descriptor — see [Date-range header](#date-range-header) |
| `pageFilters` | Array | `[]` | Optional page-level filter controls rendered in the header — see [Page filters](#page-filters). Each entry `\{ key, label?, type?: 'select', options: [\{ value, label \}], default? \}`. The selection is written into the reactive workspace context, so widgets can read it via a `@page.<key>` / `@workspace.<key>` token. |

A widget definition's own `headerActions` (`[{ label, icon?, variant?, visibleWhen?, action }]`) draw as buttons in its card's title row. Under CnPageRenderer a click goes through the page's dispatcher (`cnDispatchAction`), as on a detail page, so `action: { "type": "open-modal", "target": "<RegistryDialog>" }` opens that app dialog (DqCatalogus "Importeren" on the Uit de Marktplaats card); outside the renderer it dispatches with the page's router.

#### Widget definition

| Field | Type | Description |
|-------|------|-------------|
| `id` | String | Unique widget identifier |
| `title` | String | Widget title shown in the wrapper header |
| `type` | String | `'custom'` (default), `'tile'`, or `'chart'`. `'chart'` mounts CnChartWidget; chart inputs ride `props` |
| `props` | Object | Free-form widget-specific props. For chart widgets: `{ chartKind, series, categories, labels, options, colors, toolbar, legend, height, width, unavailableLabel, dataSource? }` |
| `iconUrl` | String | Header icon image URL |
| `iconClass` | String | Header icon CSS class |
| `titleIconPosition` | String | Position of the `widget-{id}-title-icon` slot: `'left'` (before title) or `'right'` (after actions, default) |
| `titleIconColor` | String | CSS color applied to the title-icon slot container (e.g. `'#e74c3c'`) |
| `buttons` | Array | Footer buttons: `[{ text, link }]` |
| `itemApiVersions` | Number[] | NC Dashboard API versions — triggers auto-rendering |
| `reloadInterval` | Number | Auto-refresh interval in seconds (NC widgets) |

#### Layout item

| Field | Type | Description |
|-------|------|-------------|
| `id` | String \| Number | Unique placement ID |
| `widgetId` | String | References a widget `id` from the `widgets` array |
| `gridX` | Number | Column start (0-based) |
| `gridY` | Number | Row start (0-based) |
| `gridWidth` | Number | Width in grid columns |
| `gridHeight` | Number | Height in grid rows |
| `showTitle` | Boolean | Whether to show the wrapper header (default `true`) |
| `flush` | Boolean | Whether the widget body renders flush — edge-to-edge with **no** wrapper content padding. **Default `true`** for dashboard content widgets (tables, KPIs, charts, custom/integration), so a borderless table or KPI meets the card edges. Set `flush: false` to restore the padded box for content that needs breathing room. |
| `dateChip` | Boolean | Show the per-widget date-range chip (see [Per-card date chip](#per-card-date-chip-layoutdatechip)) |
| `showActions` | Boolean | Forwarded to CnWidgetWrapper — set `false` to drop the header overflow menu on compact tiles |
| `styleConfig` | Object | Style overrides passed to CnWidgetWrapper |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `layout-change` | `layout[]` | Emitted when the user drags or resizes a widget; payload is the full updated layout array |
| `edit-toggle` | `boolean` | Emitted when the Edit/Done button is clicked; payload is the new editing state |
| `date-range-change` | `{ from, to, preset }` | Emitted on every range change AND on mount when the date-range feature is enabled. Tracks the picker's current value. |
| `page-filter-change` | `{ key, value }` | Emitted when a [page filter](#page-filters) selection changes. The value is also written into the reactive workspace context. |

### Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `header-actions` | — | Extra buttons in the page header (right side) |
| `title-meta` | — | Content on the title's row, right of the title, such as a page-wide picker. A manifest fills it with `page.slots: { "title-meta": "<RegistryName>" }` |
| `body` | — | Replaces the empty state, the content items and the widget grid with the host's own body; the header and actions stay. CnPageRenderer puts a page's page-level `widgets[]` with `slot: "body"` here (#1265) |
| `widget-{widgetId}` | `{ item, widget }` | Custom content for a specific widget |
| `widget-{widgetId}-actions` | `{ item, widget }` | Header action buttons for a specific widget |
| `widget-{widgetId}-title-icon` | `{ item, widget }` | Extra icon in the widget header; position and color controlled by `titleIconPosition` / `titleIconColor` on the widget definition |
| `empty` | — | Custom empty state when no layout items exist |

## Date-range header

When the `dateRange` prop is set with `enabled: true`, the dashboard renders a [`CnDateRangePicker`](./cn-date-range-picker.md) between the page header and the widget grid. The selected range is:

- emitted on every change via `@date-range-change`,
- optionally persisted to `localStorage` (when `persistKey` is set),
- provided to every descendant widget through the `cnDashboardDateRange` injection key as a reactive Vue ref,
- published into the page-level workspace context as `dateFrom` / `dateTo` / `datePreset`, so any declarative widget can scope itself to the active window via the optional filter tokens `@workspace.dateFrom?` / `@workspace.dateTo?` (see [Re-scoping KPI counts](#re-scoping-kpi-counts-by-the-active-window)).

```vue
<CnDashboardPage
  title="Dashboard"
  :widgets="WIDGETS"
  :layout="layout"
  :date-range="{
    enabled: true,
    persistKey: 'myapp.dashboard.range',
    default: { preset: 'last-7' },
  }"
  @date-range-change="onRangeChange" />
```

### `dateRange` shape

| Field        | Type           | Description                                                                |
| ------------ | -------------- | -------------------------------------------------------------------------- |
| `enabled`    | Boolean        | When `true`, renders the picker row. When `false` / omitted, no row appears. |
| `control`    | String (opt.)  | Header control style: `'picker'` (default — `CnDateRangePicker`: a preset select + two date inputs) or `'pills'` (a compact segmented toggle-button row). |
| `placement`  | String (opt.)  | `'description'` puts the `segmented` period group at the end of the description line, after a middle dot ("Week 41 · alle teams · [Deze week \| Dit kwartaal]"), instead of in a row of its own. Ignored with a custom range, which keeps its row. |
| `default`    | Object (opt.)  | Initial `{ from, to, preset? }` when no persisted state is found.          |
| `persistKey` | String (opt.)  | When set, the chosen range is persisted to `localStorage[persistKey]`.     |
| `presets`    | Array (opt.)   | Override the preset list. See [`DEFAULT_DATE_RANGE_PRESETS`](../utilities/default-date-range-presets.md). A preset with no numeric `days` / `hours` (other than the manual `custom` entry) — e.g. `{ id: 'all', label: 'All', days: null }` — or one with `clear: true` is an "All" / clear option that removes the window. |

The resolution order is: explicit `default` → rehydrated `localStorage` (when `persistKey` set) → `last-7` preset (`now − 7d → now`).

### Re-scoping KPI counts by the active window

The chosen range is published into the page-level workspace context as
`dateFrom` / `dateTo` / `datePreset`. A declarative widget (e.g. a `stat`
KPI tile) scopes its query to the window by referencing the OPTIONAL tokens in
its `source.filter` on whichever date field it tracks:

```jsonc
{
  "type": "stat",
  "content": {
    "label": "Decisions",
    "route": { "name": "Decisions" },
    "source": {
      "register": "decidesk", "schema": "decision", "metric": "count",
      "filter": {
        "decisionDate": { "gte": "@workspace.dateFrom?", "lte": "@workspace.dateTo?" }
      }
    }
  }
}
```

The trailing `?` marks each token OPTIONAL: when the "All" preset clears the
window (empty bounds) the token stays unresolved and is dropped, so the date
filter is omitted and the tile shows its unfiltered count.

### Per-card date chip (`layout[].dateChip`)

Instead of (or alongside) the page-level header control, a KPI card can carry
its own period selector. Set `dateChip: true` on the widget's **layout** entry.
When the card shows its header (`showTitle` not `false`) the chip sits in the
header next to the title; on a **flush** card (`showTitle: false`) it floats in
the top-right corner over the content — so a compact KPI tile keeps its clean
look and still gets a date selector. This works for the registered card widgets
(`stat` / `gauge` / `delta`) and any custom-slot widget. The chip opens the same preset popover and drives the same shared
dashboard range, so every card stays in sync. Its label shows the active
preset (e.g. `7d` / `30d` / `All`) and it stays clickable even on the
unbounded "All" range. Pair with `dateRange.showHeaderPicker: false` to drop
the page-level control and rely solely on the per-card chips:

```jsonc
{
  "config": {
    "dateRange": {
      "enabled": true,
      "showHeaderPicker": false,
      "default": { "preset": "all" },
      "presets": [
        { "id": "last-7", "label": "7d", "days": 7 },
        { "id": "last-30", "label": "30d", "days": 30 },
        { "id": "all", "label": "All", "days": null }
      ]
    },
    "layout": [
      { "id": "1", "widgetId": "decisions-kpi", "gridX": 0, "gridY": 0, "gridWidth": 3, "gridHeight": 2, "showTitle": true, "dateChip": true }
    ]
  }
}
```

A preset with no numeric `days` / `hours` (other than `custom`) — e.g.
`{ id: "all", days: null }` — or one flagged `clear: true` clears the window.

### Pills control (`control: 'pills'`)

`control: 'pills'` replaces the bulky select + two date inputs with a compact
segmented toggle row — one pill per preset, rendered as `role="group"` with
`aria-pressed` on the active pill (WCAG-friendly toggle group). A
de-emphasised "Custom range" pill (dashed outline) opens a small from/to
popover, so the arbitrary-window affordance stays without two bare date inputs
sitting in the header. The active pill drives the same shared dashboard range
as the default picker — no other wiring changes.

```vue
<CnDashboardPage
  :date-range="{
    enabled: true,
    control: 'pills',
    default: { preset: 'last-30' },
    presets: [
      { id: 'last-7', label: 'Last 7 days', days: 7 },
      { id: 'last-30', label: 'Last 30 days', days: 30 },
      { id: 'last-90', label: 'Last 90 days', days: 90 },
      { id: 'custom', label: 'Custom range', days: null },
    ],
  }" />
```

### `cnDashboardDateRange` provide / inject

`CnDashboardPage` always provides `cnDashboardDateRange` — even when the feature is off — so descendants can inject without a fallback dance:

```js
import { inject, ref } from 'vue'

export default {
  setup() {
    const range = inject('cnDashboardDateRange', ref(null))
    // range.value is `{ from, to, preset }` when the feature is on,
    // and `null` when it's off.
    return { range }
  },
}
```

`CnChartWidget` consumes this injection automatically — see its [bucket data-source documentation](./cn-chart-widget.md#bucket-shorthand-time-series).

## Page filters

The `pageFilters` prop renders page-level select controls in the dashboard header. Each selection is written into the **reactive workspace context** (the same `cnWorkspaceContext` provide widgets read), so any widget can react to it through a `@page.<key>` / `@workspace.<key>` token. This is how a single period selector drives every endpoint-bound KPI on the page.

```vue
<CnDashboardPage
  title="Analytics"
  :widgets="WIDGETS"
  :layout="layout"
  :page-filters="[
    {
      key: 'period',
      label: 'Period',
      type: 'select',
      default: 'last-30',
      options: [
        { value: 'last-7', label: 'Last 7 days' },
        { value: 'last-30', label: 'Last 30 days' },
      ],
    },
  ]"
  @page-filter-change="onPeriodChange" />
```

A widget then binds its data to the selected value. With an endpoint-bound [`stat` widget](#widget-types):

```jsonc
{
  "id": "leads", "type": "stat",
  "content": {
    "label": "Leads",
    "source": { "kind": "endpoint", "url": "/api/analytics/summary", "path": "totalLeads", "params": { "period": "@page.period" } }
  }
}
```

Each entry: `key` (the context key written on change), optional `label`, `type` (only `'select'` today), `options` (`[{ value, label }]`), and an optional `default` (else the first option seeds the context on mount). Omitting `pageFilters` renders nothing and leaves the context untouched (backwards-compatible). The label and the option labels go through the app's translate.

With `placement: "description"` a filter sits on the header's description line instead of in the filter row: a select as a compact select, one with `control: "segmented"` as a segmented group. They stand in the order the page declares them (DqProcesanalyse: "Gemiddeld | Mediaan", then "Laatste 12 maanden" and "Alle zaaktypen"), before a `dateRange` period group on the same line. A select is set off by a middle dot from a segmented group that follows it, not from another select.

### Options read from a source (`optionsFrom`)

A filter can read its options instead of listing them, as the case-type filter of a reporting dashboard does:

```json
{ "key": "caseType", "label": "Filter by case type", "clearable": true, "placeholder": "All case types",
  "optionsFrom": { "register": "dossiq", "schema": "caseType", "filter": { "hasSla": true } } }
```

`optionsFrom` is `{ register, schema, filter? }` (OpenRegister objects; tokens in `filter` resolve) or `{ url, params?, responsePath? }` (an app endpoint). `valueField` and `labelField` pick the option's value and label (default the `id` or uuid, and `title` or `name`). `clearable: true` lets the reader clear the select back to all: the context key becomes `null` and nothing is seeded on mount, and `placeholder` says what an empty select means. A filter that is not clearable is seeded with the first option read.

### A quarter filter (`type: "quarter"`)

```json
{ "key": "quarter", "label": "Quarter", "type": "quarter", "count": 8 }
```

The filter generates its own options: the current quarter first, then the `count - 1` quarters before it (default 8 in all). Each is valued `YYYY-Qn`, the form a quarterly report endpoint reads, and labelled "Q2 2026". The current quarter is seeded on mount, so a widget reading `@workspace.quarter` has a value on its first read. `type: "year"` does the same for years: the current year first, `count` years in all (default 5), valued `YYYY`. `ahead: n` puts the n coming years above the current one (a supervision plan is drawn up for next year in the autumn); the filter still starts on the current year.

## Built-in page-level Actions menu

The dashboard header carries the shared [`CnActionsMenu`](./cn-actions-menu.md) overflow `…` — **Refresh**, **Documentation**, and **Request a feature** — next to the edit toggle. This is the **page-level** menu, distinct from each widget's own menu (the per-widget ones emit `@widget-refresh` / `@widget-request-feature`).

- **Refresh** emits `@refresh` and, unless suppressed via `event.preventDefault()`, fires the `cn:page:refresh` event-bus channel with `{ widgetId, title }`.
- **Documentation** renders only when `documentationUrl` is set, opening it in a new tab.
- **Request a feature** opens the report dialog, then the forge's feature-request issue form with the `dashboard:<id>` surface as its English headline, when mounted under `CnAppRoot`.

Refresh and Request-a-feature are on by default for the page-level menu; opt out with `:show-refresh="false"` / `:show-request-feature="false"`. Set `:page-id` for a stable id/surface.

### Per-widget Refresh

Each widget's own overflow menu shows Refresh based on `widgetShowRefresh` (tri-state, default `null` = **auto**). For **custom-slot** widgets, auto shows Refresh only when the app attached a `@widget-refresh` listener that will handle it — so a dashboard that refreshes centrally by another route (e.g. a header button bumping a shared signal) gets no dead per-widget buttons. Force all custom widgets on/off with `:widget-show-refresh="true"`/`false`. Built-in **chart / NC / integration** widgets always show Refresh (they refresh via the `cn:widget:refresh` bus or their renderer).

`:show-refresh="false"` (or `config.showRefresh: false` in a manifest) **also** drops the Refresh item from every **widget's** own overflow menu — handy for a read-only dashboard whose widgets have no refetch wired (Request-a-feature stays). A widget can override this individually with `showRefresh` / `hideRefresh` on its `widgets[]` definition or `layout[]` entry:

```js
// page Refresh off, but this one widget keeps it
widgets: [{ id: 'live-feed', type: 'custom', showRefresh: true }]
// page Refresh on, but drop it from a static section
widgets: [{ id: 'revenue-over-time', type: 'custom', hideRefresh: true }]
```

Each **per-widget** menu also surfaces a **Documentation** item. Its URL resolves to the widget def's own `documentationUrl` when set, otherwise it inherits the page-level `documentationUrl` — so a documented dashboard shows Documentation on every widget without per-widget config.

## In-body sections (`bodyWidgets`)

The `bodyWidgets` prop hosts **registered host-app section components** alongside the widget grid — the dashboard equivalent of [`CnDetailPage`'s `bodyWidgets`](./cn-detail-page.md#props). This is how a bespoke analytics dashboard (a custom funnel / time-series / channel-bar chart that reads its own REST endpoint) becomes a `type: "dashboard"` page **without rewriting the charts** — the chart stays a registered component and surfaces as an in-body section.

Each section resolves its `component` from the v2 `cnRegistry` (any entry exposing a `.component`) first, then the legacy `cnCustomComponents` map — the same resolver `type: "custom"` pages use. No sidebar tab is required (unlike integration widgets). A name in neither registry renders an inline error; the page never breaks. Reuses [`CnBodySections`](./cn-body-sections.md).

```jsonc
{
  "type": "dashboard",
  "config": {
    "bodyWidgets": [
      { "id": "funnel", "component": "ConversionFunnel", "title": "Funnel",
        "placement": "before-grid",
        "props": { "period": "@workspace.period", "currency": "@config.currency" } },
      { "id": "channels", "component": "ChannelBarChart", "placement": "after-grid", "colSpan": 6 }
    ]
  }
}
```

- **`placement`** — `before-grid` (above the grid, renders even when there are no grid widgets), `after-grid` (below it), or `end` (the default; the last body content). Each section renders exactly once.
- **`props`** — token-resolved against the page context: `@workspace.<key>` / `@page.<key>` (page-level workspace state, e.g. a `pageFilters` selection), `@config.<key>` (app config, see below), plus the time / `@me` / `@objectId` tokens. An unresolved optional token (`@workspace.<key>?`) is dropped so the child sees `undefined`.
- **`colSpan`** — 1–12 grid span when sections at one placement share a row.

The section context (`{ register, schema, objectId, workspace, config }`) is also `provide`d on `cnSectionContext`, so a section component can `inject('cnSectionContext')` instead of taking explicit props. The optional object scoping (`register` / `schema` / `objectId`) comes from `integrationContext`.

## App config tokens (`@config.<key>`)

The `appConfig` prop is a page-level config map exposed to declarative widget / section config via the **`@config.<key>` token**, and `provide`d to descendants on `cnAppConfig`. Its primary use is making a setup-wizard-captured value (e.g. the reporting **currency**) actually format the dashboards instead of a hard-coded `EUR`:

```jsonc
{
  "id": "revenue", "type": "stat",
  "content": {
    "label": "Revenue",
    "source": { "kind": "endpoint", "url": "/api/finance/revenue", "path": "total" },
    "format": { "style": "currency", "currency": "@config.currency", "decimals": 0 }
  }
}
```

```vue
<CnDashboardPage :widgets="WIDGETS" :layout="layout" :app-config="appConfig" />
```

A manifest renderer typically seeds `appConfig` from `loadState(appId, 'config', {})`. `@config.<key>` also interpolates into an endpoint source's URL / params and into OpenRegister filter values. It is **backwards-compatible**: a literal `"EUR"` still works, and a required `@config.<key>` that is unset falls back to the format's default (`EUR` for currency, empty for prefix/suffix) rather than rendering the raw token. A trailing `?` marks the token optional (dropped from filters when unset). The page merges its own `appConfig` over a config an ancestor provides on `cnAppConfig` (an app root's settings), key by key, so an app can provide its settings once. A registry widget's `content` takes the token too, at any depth: `{ "type": "kb-search", "content": { "space": "@config.xwiki_default_space?" } }` searches the admin's default space, and an unset optional token becomes empty.

Each **per-widget** menu also surfaces a **Documentation** item. Its URL resolves to the widget def's own `documentationUrl` when set, otherwise it inherits the page-level `documentationUrl` — so a documented dashboard shows Documentation on every widget without per-widget config.

## In-body sections (`bodyWidgets`)

The `bodyWidgets` prop hosts **registered host-app section components** alongside the widget grid — the dashboard equivalent of [`CnDetailPage`'s `bodyWidgets`](./cn-detail-page.md#props). This is how a bespoke analytics dashboard (a custom funnel / time-series / channel-bar chart that reads its own REST endpoint) becomes a `type: "dashboard"` page **without rewriting the charts** — the chart stays a registered component and surfaces as an in-body section.

Each section resolves its `component` from the v2 `cnRegistry` (any entry exposing a `.component`) first, then the legacy `cnCustomComponents` map — the same resolver `type: "custom"` pages use. No sidebar tab is required (unlike integration widgets). A name in neither registry renders an inline error; the page never breaks. Reuses [`CnBodySections`](./cn-body-sections.md).

```jsonc
{
  "type": "dashboard",
  "config": {
    "bodyWidgets": [
      { "id": "funnel", "component": "ConversionFunnel", "title": "Funnel",
        "placement": "before-grid",
        "props": { "period": "@workspace.period", "currency": "@config.currency" } },
      { "id": "channels", "component": "ChannelBarChart", "placement": "after-grid", "colSpan": 6 }
    ]
  }
}
```

- **`placement`** — `before-grid` (above the grid, renders even when there are no grid widgets), `after-grid` (below it), or `end` (the default; the last body content). Each section renders exactly once.
- **`props`** — token-resolved against the page context: `@workspace.<key>` / `@page.<key>` (page-level workspace state, e.g. a `pageFilters` selection), `@config.<key>` (app config, see below), plus the time / `@me` / `@objectId` tokens. An unresolved optional token (`@workspace.<key>?`) is dropped so the child sees `undefined`.
- **`colSpan`** — 1–12 grid span when sections at one placement share a row.

The section context (`{ register, schema, objectId, workspace, config }`) is also `provide`d on `cnSectionContext`, so a section component can `inject('cnSectionContext')` instead of taking explicit props. The optional object scoping (`register` / `schema` / `objectId`) comes from `integrationContext`.

## App config tokens (`@config.<key>`)

The `appConfig` prop is a page-level config map exposed to declarative widget / section config via the **`@config.<key>` token**, and `provide`d to descendants on `cnAppConfig`. Its primary use is making a setup-wizard-captured value (e.g. the reporting **currency**) actually format the dashboards instead of a hard-coded `EUR`:

```jsonc
{
  "id": "revenue", "type": "stat",
  "content": {
    "label": "Revenue",
    "source": { "kind": "endpoint", "url": "/api/finance/revenue", "path": "total" },
    "format": { "style": "currency", "currency": "@config.currency", "decimals": 0 }
  }
}
```

```vue
<CnDashboardPage :widgets="WIDGETS" :layout="layout" :app-config="appConfig" />
```

A manifest renderer typically seeds `appConfig` from `loadState(appId, 'config', {})`. `@config.<key>` also interpolates into an endpoint source's URL / params and into OpenRegister filter values. It is **backwards-compatible**: a literal `"EUR"` still works, and a required `@config.<key>` that is unset falls back to the format's default (`EUR` for currency, empty for prefix/suffix) rather than rendering the raw token. A trailing `?` marks the token optional (dropped from filters when unset). The page merges its own `appConfig` over a config an ancestor provides on `cnAppConfig` (an app root's settings), key by key, so an app can provide its settings once. A registry widget's `content` takes the token too, at any depth: `{ "type": "kb-search", "content": { "space": "@config.xwiki_default_space?" } }` searches the admin's default space, and an unset optional token becomes empty.

## A description chosen by the reader's role (`descriptionByRole`)

`descriptionByRole: { "<role>": "text" }` replaces `description` with the line of the reader's role, read from `manifest.runtime.user.primaryRole` (the same value `visibleIf: { "user.primaryRole": ... }` reads). A role without an entry, or a page whose runtime names no role, keeps `description`. The chosen line is translated and its `{filter.<key>}`, `{dateRange}` and `{today|<format>}` tokens are filled like `description`; a `descriptionSource` answer still wins over both.

```json
"config": {
  "greeting": "date",
  "descriptionByRole": {
    "hr": "HR employee · school-wide, all locations",
    "team-lead": "team lead · school-wide"
  }
}
```

## The name of the instance's school (`descriptionSchool`)

A `description` or `descriptionByRole` line can hold the token `{school}`. `descriptionSchool: { register, schema, nameProperty?, without? }` says where its name comes from: when the schema holds exactly one object, the token becomes that object's `nameProperty` (default `name`). With none, several or a failed read, the page shows the role's line from `without` (`{ "<role>": "text" }`); a role without one shows its line with the token and the space before it dropped. A page without `descriptionSchool`, or whose lines hold no `{school}`, reads nothing.

```json
"config": {
  "descriptionByRole": { "hr": "HR employee · all locations of {school}" },
  "descriptionSchool": {
    "register": "learniq",
    "schema": "school",
    "without": { "hr": "HR employee · all locations" }
  }
}
```

## A description read from an endpoint (`descriptionSource`)

`descriptionSource: { url, path? }` replaces `description` with the text at `path` (default `text`) of the url's answer; an unreadable answer keeps `description`. The url may name the page's tokens, `@workspace.<key>` (a page filter's value), `@config.<key>` and `@objectId`, filled as a widget's `endpointSource` is. It does not read while a workspace value the url names (without `?`) is still empty, so a filter that sets its value after the page opens causes no half-built request. When a page filter changes the filled url, the page reads the description again; when that read fails it shows `description`, not the line of the previous value. A url without tokens is read once per load.

```json
"descriptionSource": {
  "url": "/apps/dossiq/api/supervision-plans/year/@workspace.year/progress",
  "path": "description"
}
```

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnDashboardPage.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnDashboardPage/CnDashboardPage.vue) and update automatically whenever the component changes.

<GeneratedRef />

## Hiding the header row (`showHeader`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showHeader` | `Boolean` | `true` | `false` (manifest `config.showHeader: false`) drops the header row: title, description, header actions and the edit toggle, for a page that opens with its own heading such as a greeting widget. The title stays as a visually hidden heading so the page keeps an accessible name. |

A widget definition or layout entry can carry `headerLink` (`{ label, route?, params?, query?, href? }`); the page forwards it to [CnWidgetWrapper](./cn-widget-wrapper.md), which draws it as a text link in the widget header. A registry widget that reports its own header (the `header` event of `record-list` and `facts`: the link with the total filled in, a note such as "3 in totaal", one action, a pill such as record-list's `headerPillFrom` "2 nieuw") gets it on its dashboard card as on a detail page; a `headerLink` on the placement or the definition still wins over the reported link.

## Views behind a switch (`views`)

A dashboard can offer a few views of its content, such as "My work | My team". Each view is its own widget grid. A segmented control picks one, and the chosen view renders in a region below the page's own grid.

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `views` | `Array` | `[]` | The views. Empty draws no switch and no region. |
| `defaultView` | `String` | `''` | The view that opens when the address and the stored choice name none. Empty opens the first. |
| `viewsLabel` | `String` | `''` | The accessible name of the switch. Empty reads "View". |

- Each view is `{ id, label, icon?, emptyText?, widgets, layout }`. `widgets` and `layout` have the same shape as the page's own and render with the same grid.
- The page's own `widgets` and `layout` stay above the region. Choosing a view swaps only the region.
- The chosen view is in the address (`?view=<id>`, so a link opens it) and in the user's preferences (the app's preferences endpoint, mirrored in the browser). The address wins, then the stored choice, then `defaultView`, then the first view.
- The switch is a radio group named by `viewsLabel` (default "View"). Every option carries `aria-controls` pointing at the region, a `region` landmark named after the chosen view. Arrow keys, Home and End move the choice and focus stays on the switch.
- A view with nothing to draw shows its `emptyText`, else "This view has no widgets yet.", never a blank area.

The switch sits in the page header. With `showHeader: false` it gets a row of its own above the grids. When a greeting [header widget](./cn-header-widget.md) in the page's own `widgets` has options with `view`, the greeting draws the switch and the page draws none. This is the layout of the design board: greeting with the switch, an attention card, then the view.

```json
{
  "id": "Dashboard", "type": "dashboard", "route": "/",
  "config": {
    "showHeader": false,
    "widgets": [
      { "id": "greeting", "type": "header", "content": { "greeting": true, "showDate": true, "ground": true,
        "views": { "ariaLabel": "Whose work", "options": [{ "label": "My work", "view": "mine" }, { "label": "My team", "view": "team" }] } } },
      { "id": "first-today", "type": "banner", "content": { "layout": "attention", "title": "Cases past their deadline" } }
    ],
    "layout": [
      { "id": "1", "widgetId": "greeting", "gridX": 0, "gridY": 0, "gridWidth": 12, "gridHeight": 2 },
      { "id": "2", "widgetId": "first-today", "gridX": 0, "gridY": 2, "gridWidth": 12, "gridHeight": 2 }
    ],
    "defaultView": "mine",
    "views": [
      { "id": "mine", "label": "My work",
        "widgets": [{ "id": "my-open", "type": "stat", "title": "My open cases", "content": { "source": { "register": "dossiq", "schema": "case", "metric": "count", "filter": { "assignee": "@me" } } } }],
        "layout": [{ "id": "m1", "widgetId": "my-open", "gridX": 0, "gridY": 0, "gridWidth": 3, "gridHeight": 2 }] },
      { "id": "team", "label": "My team", "emptyText": "Your team has no open cases.",
        "widgets": [{ "id": "team-open", "type": "stat", "title": "Team open cases", "content": { "source": { "register": "dossiq", "schema": "case", "metric": "count" } } }],
        "layout": [{ "id": "t1", "widgetId": "team-open", "gridX": 0, "gridY": 0, "gridWidth": 3, "gridHeight": 2 }] }
    ]
  }
}
```

A drag or resize in a view's grid while editing is written back into that view's `layout`, and the page emits `view-layout-change` with `{ view, layout }`.

### Each view arranged per user (`userLayout`)

> **Deprecated: layout belongs to Buildiq.** Arranging a page is Buildiq's job (Ruben, 18 Oct 2026): its **Indeling aanpassen** edits the layout everybody sees. `userLayout` still works for this release and will be removed after it. While Buildiq edits the page (`cnEditingBody`), the grid shows the manifest layout, and a drag or resize goes into the manifest Buildiq saves, also on a page with `userLayout`. A user arrangement made outside an in-page edit session is saved at once, because no **Done** follows to save it.


With `config.userLayout: true` a user arranges each view for themselves, exactly as they arrange the page's own grid:

- In edit mode the view grid is draggable too. A drag moves the user's copy of the view, never the manifest `layout`.
- Leaving edit mode stores every view the user moved, once, as a user preference under `dashboard-layout.<page>.view.<view>` (the server, mirrored in the browser, through the same [`dashboardLayoutsPlugin`](../store/plugins/dashboard-layouts.md) calls as the page's own grid). The next visit opens with it.
- The manifest decides which widgets a view has; the record only moves them.
- Edit mode shows **Reset layout**. It returns the page's own grid and the chosen view to the manifest and emits `user-layout-reset` and `view-layout-reset` with `{ view }`. Other views keep the user's arrangement.

```json
{ "id": "Dashboard", "type": "dashboard", "config": { "userLayout": true, "views": [ ... ] } }
```

The page needs an app id to store under: its `appId` prop, else the one `CnAppRoot` provides.

## A widget's own menu items (`menuActions`, Customize and Hide)

A widget definition's `menuActions` (`[{ label, icon?, visibleWhen?, action }]`, the `headerActions` shape) are the first group of its card's ⋯ menu, followed by a separator, and dispatch like header actions (Launchpad's Mijn taken: "Nieuwe taak" opening the `nc-task` form). The menu then reads Refresh, Customize widget, Hide widget, a separator, and Documentation / Request a feature / Report a problem. A widget without menu actions shows no first group and no separator.

Customize widget appears when `allowEdit` is on and opens the same editor as the edit-mode cog; Hide widget appears when the page has a `layoutPanel` and the section is not locked, and hides the section through the layout panel's save path. Both are `CnWidgetWrapper`'s `showConfigure` / `showHide` with its `configure` / `hide` events, which this page sets per grid widget.

```json
{ "id": "my-tasks", "type": "object-list", "title": "Mijn taken",
  "menuActions": [{ "label": "Nieuwe taak", "action": { "type": "open-form", "schema": "nc-task" } }] }
```

## Dropping the widget menus (`showWidgetActions`)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showWidgetActions` | `Boolean` | `true` | `false` (manifest `config.showWidgetActions: false`) drops the overflow Actions menu from every widget that does not set `showActions` itself, for a dashboard whose widget headers carry a `headerLink` and nothing else. A widget with `showActions: true` keeps its menu. |

In the board look `showWidgetActions: false` also drops the Add footer of the list widgets (`table`, `object-list`): they receive `allowCreate: false` unless their content sets `allowCreate` itself. This holds on a `config.widgets` dashboard too, where the catalog widgets (`banner`, `table`, `stat` and the rest) mount through the widget registry next to tile, chart and stats-block widgets.

A `header` widget whose content sets `ground: true` is drawn without a card; see [CnHeaderWidget](./cn-header-widget.md).

## `gridFloat`, `showButtons` and stacked stats blocks (zuiddrecht-pixel-gaps-3)

- `gridFloat` (manifest `config.gridFloat`, default `true`): `false` packs widgets upward, so a size-to-content widget that shrinks closes the gap under it.
- `gridSideColumn` (manifest `config.gridSideColumn`, and per view `views[].gridSideColumn`): `{ width, from? }` draws the layout entries with `track: "side"` at a fixed width and those with `track: "main"` in the rest (DqMijnWerk: side cards 320px); entries without a track keep the twelve shares. A view without one keeps the twelve shares (DqMijnTeam's two halves).
- A placement or widget definition with `showButtons: false` renders without its footer links.
- A `stats-block` definition with `content.layout: "stacked"` (or `props.layout`) renders its blocks in the stacked board look.

## The board look (`look: "board"`)

With the app in the board look (`cnLook`, from `screens-chrome-parity`) the page
draws the dashboard of the screens (canon sections 2 and 7). Without it nothing
below changes.

- **Header.** The title is an `h1` of 28px/700 and the description a 15px grey
  line under it. The buttons are 40px high with a 10px gap, in this order:
  view switch, Edit layout, Actions, the buildiq square, then the manifest's
  `headerActions` (and the `#header-actions` slot) with the primary rightmost.
- **Period as a segmented group.** `dateRange.control: "segmented"` renders the
  presets as one compact `CnSegmentedControl` named "Period", each segment
  with `aria-pressed`, in a row of its own under the header. A `custom` preset
  becomes the last segment and opens the from/to popover. It runs the same
  range change as a pill (persistence, `date-range-change`,
  `cnDashboardDateRange`).
  With `dateRange.placement: "description"` the group ends the description
  line instead ("Week 41 · alle teams · [Deze week | Dit kwartaal | Dit jaar]").
- **Widget subtitle.** A widget definition's `subtitle` is a muted line under
  the card's title ("Dit kwartaal, beslist binnen de termijn"), the
  counterpart of `eyebrow` above it.
- **KPI row.** `config.kpiRow` lists widget ids that render above the grid, in
  that order, in a `CnKpiGrid` with `columns="auto"`
  (`repeat(auto-fit, minmax(200px, 1fr))`, gap 16). They are not GridStack
  items and are not part of the emitted layout; in edit mode the row stays
  fixed. An id that names no widget is skipped with a development warning.

```json
{
  "config": {
    "kpiRow": ["kpi-new", "kpi-waiting", "kpi-deadline", "kpi-published"],
    "dateRange": { "enabled": true, "control": "segmented", "presets": [
      { "id": "last-7", "label": "7 days" }, { "id": "quarter", "label": "Quarter" }
    ] }
  }
}
```

The KPI tile in this look is described in the CnStatWidget docs.

## Greeting, switch row and the Actions menu (screens-dashboard-greeting-header)

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `greeting` | `Boolean \| String \| Object` | `false` | `true` or `"first"` (manifest `config.greeting`) writes the header subtitle as "Good afternoon, Pieter · Monday 5 October 2026", followed by the description after another middle dot. `"full"` uses the whole display name. `"date"` leads with the date alone, capitalised ("Tuesday 7 October 2026 · ..."), and `{ "label": "Customer contact" }` puts the translated label where the greeting would be ("Customer contact · Wednesday 7 October 2026 · ..."), since manifest schema 2.111.0. |
| `viewLinks` | `Array` | `[]` | Small pills on a row under the header (manifest `config.viewLinks`): each `{ label, icon?, route?, href? }`, `route` a route name or a location. The label is an i18n key. An entry without a label or a target is skipped. |
| `showActionsMenu` | `Boolean` | `true` | `false` removes the page Actions menu from the header. |

In the board look the page view switch (`views`) sits on the same row, left of the pills, instead of among the header actions.

```json
{ "greeting": true, "showActionsMenu": false, "allowEdit": false, "viewLinks": [{ "label": "Your queue", "icon": "TrayFull", "route": "Queue" }] }
```

## On a phone

Below 640px of window width, in every look, the grid reflows to one column in reading order (top to bottom, then left to right) and the page does not scroll sideways; `responsive: false` (manifest `config.responsive: false`) or your own `columnOpts` turns this off. The touch sizes below are the board look's. A widget that grows when its content wraps, such as a bar of chips, sets `sizeToContent: true` in its layout item. The compact chips wrap and are 44px high, the bar's switch and select are 44px, and record-list rows, KPI tiles and the widget Actions button are at least 44px. Without the board look the grid keeps its fixed columns.

A widget definition's `borderless` drops its card: `true` everywhere, `"narrow"` on a phone only, `"wide"` on a wider window only. It applies when the layout placement sets no `borderless` of its own, and it is the only way for a `kpiRow` widget, which has no placement (PqMobiel's filter bar).

## A title per view (`views[].title`)

A view can carry a `title`: while that view is open, the page heading reads it instead of the page's own title
(board DqMijnTeam: "Mijn werk" becomes "Mijn team"; manifest schema 2.119.0). It goes through the app's translate. A view without one keeps the
page title.

```json
{ "views": [{ "id": "mine", "label": "My work" }, { "id": "team", "label": "My team", "title": "My team" }] }
```

## A view for some readers only (`views[].visibleWhen`)

A view can carry `visibleWhen`, the same condition a widget takes (manifest schema 2.201.0). The view is offered only when the
condition holds for the reader: a school's Today offers "Mentor" only to a teacher who mentors a group. The condition is read once
when the page opens. Until it answers, and when it cannot be read, the view is not offered (fail-safe). When the views left out
leave a single view, the page draws no switch, and an address naming a hidden view opens the default view instead.

```json
{ "views": [
  { "id": "teacher", "label": "Teacher" },
  { "id": "mentor", "label": "Mentor", "visibleWhen": { "endpoint": "/apps/learniq/api/timetable/mentor-classes", "field": "classes", "op": "notEmpty" } }
] }
```

When the reader's role decides, use `visibleIf` instead: the same test a menu entry takes, against the manifest runtime. It
needs no request, so the view and its widgets load at once instead of after a condition read. Without runtime data the view
is not offered. A view with both keys is offered only when both hold, and its `visibleWhen` is not read when `visibleIf` fails.

```json
{ "id": "school", "label": "School today", "visibleIf": { "user.primaryRole": { "in": ["administration-manager", "team-lead", "admin"] } } }
```

## Arrange the page in a side panel (`layoutPanel`)

| Prop | Type | Default | Description |
|---|---|---|---|
| `layoutPanel` | `Boolean` | `false` | Manifest `config.layoutPanel: true` (schema 2.189.0). Adds an "Arrange page" button to the header that opens a side panel, "Arrange this page", listing the grid's sections in reading order. Each has a checkbox to show or hide it and a handle to drag it into another place (or move it with the arrow keys). "Save layout" stores the result per user and "Back to default" returns to the manifest layout. Turns `userLayout` on. |
| `layoutPanelLocked` | `Array<string>` | `[]` | Manifest `config.layoutPanelLocked` (schema 2.201.0). Widget ids the layout panel lists but does not let the user hide, such as the page's main work list. They can still be moved; their checkbox stays checked and disabled and reads "Always shown". Saving never stores them hidden, and a stored layout that hid one draws it anyway. |
| `autoRefresh` | `boolean \| object` | `null` | Manifest `config.autoRefresh`. Reads the widgets again every `intervalSeconds` (default 300) by firing `cn:page:refresh`, in place (no reload, the scroll position stays), and draws a refresh button in the header (`button`, default true) that spins while the reads land. When the reads keep failing and the last good one is older than `staleAfterSeconds` (default 600), a warning reads "Data may be outdated. Last updated: \<time>" with Retry. A widget's read counts as failed when the promise it hands to `waitUntil` answers `false` (useEndpointSource does). The timer is cleared when the page goes. |
| `notificationsBadge` | `boolean \| string` | `false` | Manifest `config.notificationsBadge` (schema 2.203.0). A header badge with the signed-in user's unread Nextcloud notifications of an app (`true`: this page's `appId`; a string: that app id). It opens their list (icon, summary, relative time, link); opening one marks it read and lowers the count. Nothing shows at 0 or without the notifications app. See CnNotificationsBadge. |
| widget `collapsible` | `boolean` | `false` | On a widget definition (or layout entry): the card draws a chevron that folds it to its header. With `userLayout` / `layoutPanel` the fold is stored with the user's layout and survives a reload; Back to default opens it again. See CnWidgetWrapper `collapsible`. |

The board PqMijnWerkIndelen draws this. The sections swap places: the first section in the new order takes the place
(column, row, width) of the first section in the old order, and so on, each keeping its own height, so the page keeps
its shape. A hidden section stays in the user's record with `hidden: true` and is not drawn; the KPI row is not listed.
The panel sits at the right edge under the Nextcloud header, over the page, and takes the full width on a phone.

```json
{ "id": "MyWork", "type": "dashboard", "config": { "layoutPanel": true, "kpiRow": ["my-lens"] } }
```

## Downloading the figures

`config.download: true` puts a **Download** button in the page header. It saves
`<downloadName>-<yyyy-mm-dd>.csv` with the header row `widget,label,value`:

- a `stat` tile with an OpenRegister `source`: one row with its label and count;
- a `chart` whose `dataSource.aggregate` counts per `groupBy`: one row per group;
- an `object-table`: one row per record, its columns joined by ` | ` as the label.

The figures are read with the same OpenRegister calls the widgets make, and the
button stays disabled until they are in. A widget whose read fails writes one row
with the value `error`; other widget kinds, and tiles reading an app endpoint,
are left out. The file is UTF-8 with a byte order mark, so a spreadsheet opens
Dutch labels correctly.

```json
{ "id": "ApplicationsReport", "type": "dashboard", "config": { "download": true, "downloadName": "buildiq-applications", "widgets": [], "layout": [] } }
```

## A report page over one endpoint

Widgets that declare the same `endpointSource` (same `url` and `params`) share one request, and each plucks its own part of the answer with `responsePath`. A page filter (`select` or `segmented`) writes its value to `@workspace.<key>`; when the reader changes it, the shared request is sent again once and every widget updates. A widget on another tab reads the answer that is already loaded. When the endpoint fails, every widget shows the same error.

```json
{
  "id": "team-report",
  "type": "dashboard",
  "config": {
    "pageFilters": [{ "key": "team", "control": "select", "options": [{ "value": "a", "label": "Team A" }] }],
    "widgets": [
      { "id": "open", "type": "stat", "content": { "endpointSource": { "url": "/apps/myapp/api/report", "params": { "team": "@workspace.team" }, "responsePath": "kpi.open" } } },
      { "id": "rows", "type": "object-table", "content": { "endpointSource": { "url": "/apps/myapp/api/report", "params": { "team": "@workspace.team" }, "responsePath": "rows" } } }
    ]
  }
}
```
