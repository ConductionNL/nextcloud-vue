import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnChartWidget.md'

# CnChartWidget

ApexCharts wrapper for dashboard and detail page widgets. Supports area, line, bar, pie, donut, and radialBar chart types with Nextcloud-themed defaults. The chart library is a peer dependency — consuming apps must install `apexcharts` and `vue-apexcharts`.

## Try it

<Playground component="CnChartWidget" />

## Usage

```vue
<!-- Area chart with categories -->
<CnChartWidget
  type="area"
  :series="[{ name: 'Requests', data: [10, 41, 35, 51, 49, 62] }]"
  :categories="['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']"
  :height="250" />

<!-- Pie chart -->
<CnChartWidget
  type="pie"
  :series="[44, 55, 13, 33]"
  :labels="['Active', 'Pending', 'Closed', 'Draft']" />

<!-- Bar chart with custom options -->
<CnChartWidget
  type="bar"
  :series="barSeries"
  :options="{ plotOptions: { bar: { horizontal: true } } }" />
```

When ApexCharts is not available a fallback slot or `unavailableLabel` is shown:

```vue
<CnChartWidget type="area" :series="series">
  <template #fallback>
    <p>Charts require the apexcharts package.</p>
  </template>
</CnChartWidget>
```

## Manifest usage (recommended)

When `CnDashboardPage` resolves a widget definition with `type: "chart"`, it mounts CnChartWidget automatically. Manifest authors do NOT mount this component themselves — declare a chart widget in `pages[].config.widgets[]` instead:

```json
{
  "id": "sla-trend",
  "title": "myapp.sla_trend",
  "type": "chart",
  "props": {
    "chartKind": "line",
    "series": [{ "name": "SLA %", "data": [82, 88, 91, 93] }],
    "categories": ["Q1", "Q2", "Q3", "Q4"],
    "options": { "stroke": { "width": 3 } }
  }
}
```

The dispatcher forwards `props.chartKind` as the apex `type` and passes through `series`, `categories`, `labels`, `options`, `colors`, `toolbar`, `legend`, `height`, `width`, `unavailableLabel`.

### Height on a dashboard tile

A dashboard tile's height is fixed by its grid units, so a chart tile that authors no `height` gets `'100%'` — the chart fits the tile. The standalone default (a pinned 250px) is taller than the content box of a typical `gridHeight: 4` tile, which made the tile scroll the graph instead of showing it. Author a `height` in the widget's `props` (or its in-app `content`) to pin one deliberately.

Percentage heights need an ancestor with a resolved height. Inside `CnWidgetWrapper` that is already true; in a page region sized by its content, pin a pixel height instead.

## `dataSource` — resolving series + categories from OpenRegister

`CnChartWidget` accepts a `dataSource` block that resolves `series` / `categories` / `labels` from a GraphQL query against OpenRegister. Three shapes are supported:

### Count shorthand

```js
dataSource: {
  schema: 'meeting',
  filter: { lifecycle: 'review' },
  aggregate: 'count',
}
// → { count: 4 } (use the raw `graphql:` form for chart series)
```

### Bucket shorthand (time series)

Emits OpenRegister's `groupBy` argument with a time interval and returns `{ series, categories }` ready to feed into a line/bar chart:

```js
dataSource: {
  schema: 'call_log',
  filter: { status: 'error' },
  bucket: {
    field: 'created',
    interval: 'day',                  // case-insensitive → DAY
    fromVar: 'from',                  // default 'from'
    toVar: 'to',                      // default 'to'
    staticRange: {                    // fallback when no dashboard range
      from: '2026-05-01T00:00:00.000Z',
      to:   '2026-05-22T00:00:00.000Z',
    },
  },
}
```

When mounted under a [`CnDashboardPage`](./cn-dashboard-page.md) with `dateRange.enabled`, the widget injects `cnDashboardDateRange` and uses the dashboard's currently-selected `{ from, to }` for the GraphQL variables — every chart on the page tracks the same range. If no dashboard range is available the widget falls back to `bucket.staticRange`; if neither is available no query is fired and the chart shows its fallback / unavailable state.

#### A relative window, such as the next six months

`bucket.relativeRange` fixes the window to calendar periods counted from today, whatever the date chip says: `{ unit, offset, count }` is `count` periods of `unit` (`day`, `week`, `month`, `quarter` or `year`, default `month`; weeks start on Monday), the first one `offset` periods after the current one (default `0`, negative looks back). The window runs from the start of the first period to the end of the last, in UTC, so it is the same on any day of the current period. It takes precedence over the dashboard range and `staticRange`.

```js
// The forecast for the current month and the five after it
bucket: { field: 'closeDate', interval: 'month', metric: 'sum', metricField: 'amount', relativeRange: { unit: 'month', count: 6 } }
```

Non-count metrics are supported via `metric` (`'sum' | 'avg' | 'min' | 'max'`, case-insensitive) + a required `metricField`:

```js
bucket: {
  field: 'created',
  interval: 'week',
  metric: 'sum',
  metricField: 'amount',
  staticRange: { from: '…', to: '…' },
}
```

#### Months from a field that holds an ISO week

`bucket.fieldFormat: 'isoWeek'` (with `interval: 'month'`) reads a `bucket.field` that holds an ISO week such as `2026-W07`, not a date. The weeks are read grouped, each is placed in the month of its Thursday (the month ISO 8601 gives the week, so a week is in exactly one month), and the months inside the window are summed. Only `count` and `sum` can be summed over weeks, so any other `metric` reads as `count`. The same filter, window and `bucket.sources` rules apply.

```js
bucket: {
  field: 'weekISO',
  fieldFormat: 'isoWeek',
  interval: 'month',
  metric: 'sum',
  metricField: 'hours',
  staticRange: { from: '2026-01-01T00:00:00.000Z', to: '2026-12-31T23:59:59.999Z' },
}
```

#### A value as a share of a target

`bucket.fractionOf: { target: 40 }` shows every bucket's value as a share of the target, in percent rounded to one decimal (8 hours against a target of 40 reads 20). Pair it with `valueFormat: 'percent'` to append the `%`. A target of 0 or less, or none, leaves the values as they are. It applies to every series of the chart, the previous-year line included (a month without data stays a gap).

#### More sources in one chart, and last year beside this year

`bucket.sources` adds a series per further register query over the same interval and window. Each entry names its series and may set its own `register`, `schema`, `filter`, `field`, `metric` and `metricField`; what it leaves out comes from the first source. Its values are read on the first source's buckets (a bucket it lacks is 0), so with `options.chart.stacked` two registers stack in one chart. `bucket.name` names the first series (default: its metric field).

`bucket.seriesFields: ['prsOpen', 'prsApproved']` draws one line per named metric field of the same schema on one shared axis (the first field is the bucket's own `metricField`). `bucket.seriesField: 'account'` draws one line per distinct value of that field, named after the value: the values come from `/grouped`, each is read with `filter[account]=<value>`, and the lines share the sorted union of the bucket keys. A value without a group in a bucket leaves a gap (null), not a zero. Without either option the chart draws the single series it always did.

`bucket.compare: 'previous-year'` adds the same query a year earlier as a dashed line called "Previous year", read on this year's buckets (a month without data last year leaves a gap). When last year cannot be read the chart still shows this year.

```js
dataSource: {
  register: 'shillinq',
  schema: 'ARInvoice',
  bucket: {
    field: 'invoiceDate',
    interval: 'month',
    metric: 'sum',
    metricField: 'netAmount',
    name: 'Gefactureerd',
    sources: [{ name: 'Betaald', schema: 'Payment', field: 'paymentDate', metricField: 'amount' }],
    compare: 'previous-year',
  },
},
options: { chart: { stacked: true } },
```

Without `sources` or `compare` the chart fires one request and draws one series, as before.

### Raw GraphQL

```js
dataSource: {
  graphql: {
    query: 'query { meeting { groups { key value } } }',
    selectors: {
      series:     'meeting.groups[].value',
      categories: 'meeting.groups[].key',
    },
  },
}
```

The selector path syntax supports dot-paths with optional `[]` flat-maps. See [`selectByPath`](../utilities/composables/use-graph-q-l.md) for the full path grammar.

### Aggregation shorthand (Wave 3, #91) — group-by over an OR collection

`aggregate` as an **object** (the string form `aggregate: 'count'` stays the count shorthand above) runs a categorical group-by over the schema's objects — the "requests by status" / "cases by type" / "top skills" chart in one declarative block:

```js
dataSource: {
  register: 'crm',
  schema: 'request',
  filter: { active: true },              // shared @-token grammar
  aggregate: {
    groupBy: 'status',                   // the categorical field
    metric: 'count',                     // 'count' (default) | 'sum'
    sumField: 'hours',                   // required for metric: 'sum'
    topN: 10,                            // keep the 10 largest groups (sorted desc)
    otherBucket: true,                   // fold the remainder into a translated "Other" slice
    mergeByLabel: true,                  // one bar per label: same-label groups summed before topN
    labelResolve: {                      // when groupBy holds reference uuids:
      schema: 'billingCategory',         //   resolve each key to the referenced object…
      labelField: 'name',                //   …'s display label (default 'name')
      colorField: 'color',               //   optional per-category colour (feeds the colorMap path)
    },
  },
  drilldown: { route: 'Requests', filterParam: 'status' },
}
```

Server-first: OpenRegister's `/grouped` facet endpoint does the aggregation (the same facet the `groupBy` shorthand reaches), so the client never pulls a collection just to count it. When that endpoint is unavailable (older OR) the widget falls back to fetching the collection (capped at 1000 objects) and grouping client-side. `labelResolve` resolves reference keys through the **shared object store** (per-id cache + in-flight dedup — the `fkResolve` cell pattern), degrading to the raw key when an object can't be loaded. An explicit `colorMap` prop wins over `labelResolve.colorField` colours.

The categorical `groupBy` form takes `users: true` when its keys are Nextcloud user ids (an `assignee`, an `owner`): each bar or slice then reads the person's display name, resolved through core autocomplete (open to every signed-in user, shared per tab), and an id that does not resolve keeps its key. Drilldown and `select` still carry the raw id.

```js
dataSource: { register: 'dossiq', schema: 'case', groupBy: { field: 'assignee', metric: 'count', sort: 'desc', limit: 8, users: true } }
```

A host can set the row metrics of a `bar-list` with CSS variables on a parent element (launchpad `styleConfig.cssVars`): `--cn-chart-bar-list-gap` (row gap; 10px, wide 12px, avatars 14px), `--cn-chart-bar-line-columns` (the label, track and value columns of the default and wide lists), `--cn-chart-bar-track-height` (14px, wide 12px), `--cn-chart-bar-track-radius` (4px, wide 6px) and `--cn-chart-bar-value-weight` (600). Unset, each keeps the value in brackets.

A `bar-list` fed by the categorical `groupBy` form takes `flag: { filter, tone?, label? }` to mark rows by a second filter. The widget reads a second grouped count with `flag.filter` added to the source's filter (the cases over their deadline). A row with at least one flagged record draws its bar in the flag tone (`error`, the default, or `warning`; CSS variable `--cn-chart-bar-flag-color`) and the flagged count, muted, before its value (`--cn-chart-bar-flag-count-color`, `--cn-chart-bar-flag-count-weight`). `label` (through the host's translate, `{n}` for the count) titles that number. A row without flagged records, or a failed second read, draws as before.

```js
groupBy: { field: 'assignee', sort: 'desc', limit: 8, users: true, flag: { filter: { deadline: { lt: '@today' } }, label: '{n} over tijd' } }
```

`mergeByLabel: true` folds the groups whose labels read the same into one bar or slice, summed, and only then sorts and keeps the `topN` (2.141.0). Status types are declared per case type, so each case type's "Received" is its own id; merged, they count as one "Received" bar. Every key behind a merged bar stays for the drilldown, which then puts all of them in the query as a list (`{ status: [id1, id2] }`); a bar with one key keeps a plain value. With `labelResolve`, merging resolves every group's label, not only the top N.

### Drilldown — segment/bar click → filtered route

A `drilldown: { route, filterParam }` block on the `dataSource` makes every slice / bar click navigate with the clicked category's **raw** key (the uuid / status value, not the resolved display label) in the query: `{ [filterParam]: rawKey }`. A `route` starting with `/` is treated as a path, anything else as a route name. The folded "Other" bucket never navigates (it has no single category value). Works with both the `aggregate` and legacy `groupBy` forms.

### Picking a category (`selectable`)

With `selectable` a slice, bar or bar-list row click emits `select` with `{ field, value, label, index }`: `field` is the `groupBy` the chart groups by (else the drilldown's `filterParam`, else `''`), `value` the category's raw key, `label` what the reader sees. A host turns it into a filter on its other widgets, as a dashboard's cross-widget filter does. The folded "Other" bucket emits nothing. A drilldown still navigates, and `select` is emitted beside it.

```vue
<CnChartWidget type="donut" selectable :dataSource="{ register: 'crm', schema: 'request', aggregate: { groupBy: 'status' } }" @select="({ field, value }) => bus.publish({ dimension: field, operator: 'eq', value })" />
```

### Showing the selection (`selected`)

`selected` takes the raw keys of the categories to show as picked, usually the filter a host made from an earlier `select`. A selected bar-list row gets a ring in the text colour, a bold label and `aria-pressed="true"`. A selected bar or slice gets an outline in the text colour, drawn by the chart's shadow-root rules, so it keeps its contrast in light, dark and high-contrast themes (`Highlight` under forced colours). The chart puts the outline back after every redraw. On a `selectable` chart the host owns the selection: ApexCharts' own click darkening and slice expansion are off, so clearing `selected` clears the mark. Area and line charts show no selection.

```vue
<CnChartWidget type="bar-list" selectable :selected="['GM0355']" :dataSource="source" @select="onSelect" />
```

## `endpointSource` — endpoint-bound series/labels (Wave 2, #91)

Binds the chart to an arbitrary app REST endpoint through the shared [`useEndpointSource`](../utilities/composables/use-endpoint-source.md) engine (token-resolved `params`, request dedup + short-TTL cache, `cn:page:refresh` wiring; the chart's own `refresh()` / `cn:widget:refresh` handler force-refetches it too). **Exactly one of `dataSource` | `endpointSource`** (validator-enforced).

The response mapping keys live INSIDE the block — the flat `series` / `labels` prop names already carry the static data:

```js
// ARRAY-of-points payload (pipelinq /api/analytics/trends → { series: [{ date, value }] }):
endpointSource: {
  url: '/apps/pipelinq/api/analytics/trends',
  params: { metric: 'leads', period: '@workspace.datePreset?' },
  responsePath: 'series',
  labelsPath: 'date',                          // per-item field path
  series: [{ name: 'Leads', path: 'value' }],  // per-item field path
}

// OBJECT payload with parallel arrays:
endpointSource: {
  url: '/apps/myapp/api/pipeline-by-stage',
  labelsPath: 'labels',                        // → payload.labels (array)
  series: [{ name: 'Open value', path: 'open' }], // → payload.open (number array)
}
```

An endpoint that answers an object of label: value pairs (pipelinq's `/api/rapportage/channels` → `{ distribution: { telefoon: 1203, email: 487 } }`) is read with `entries: true`: one category per key, in the order sent, named through `entryLabels`, the values as one series named `entriesName`:

```json
"endpointSource": { "url": "/apps/pipelinq/api/rapportage/channels", "responsePath": "distribution", "entries": true, "entriesName": "Contacts", "entryLabels": { "telefoon": "Phone", "email": "Email" } }
```

When the series themselves are data (one per workflow column, per team), `seriesFrom` names the array of `{ name, data }` in the answer: the chart draws as many series as the answer holds, against the categories at `labelsPath`. It excludes `series[]`; a manifest that sets both is refused.

```json
"endpointSource": { "url": "/apps/stackiq/api/flow", "labelsPath": "weeks", "seriesFrom": "columns" }
```

For an array answer, `sort: "asc"` or `"desc"` orders the items by the first series' value (default: the answer's order), and `labels` (`{ "<answered label>": "<shown label>" }`) shows a shorter word for a label through the host's translate; a label it does not name stays as answered:

```json
"endpointSource": { "url": "/apps/dossiq/api/doorlooptijd/metrics", "responsePath": "caseTypeBreakdown", "labelsPath": "title", "sort": "asc", "labels": { "Inschrijving buitenlandse rechtspersoon": "Buitenlandse rechtspersoon" }, "series": [{ "name": "werkdagen", "path": "avgWorkingHours", "scale": 0.125 }] }
```

Pie-family charts (`pie` / `donut` / `radialBar`) flatten the FIRST mapped series into the flat value array ApexCharts expects. `params` re-resolve + the chart refetches when the dashboard date range changes (the page publishes `dateFrom` / `dateTo` / `datePreset` into the workspace context).


### Reading only when asked (`loadOn: "request"`)

An endpoint whose every read is recorded (an audit trail per read, say) should not be read because somebody opened the page. With `loadOn: "request"` in the `endpointSource` block the widget reads nothing on mount: it shows a button (`requestLabel`, default "Show") with an optional `requestHint` sentence above it, and reads only when the reader presses it. When the request changes (another period from the page filters), the last answer is dropped and the widget waits for the next press. Page and widget refreshes do not read a widget that is waiting. Each press is a fresh read, past the shared cache.

```json
"endpointSource": {
  "url": "/apps/dossiq/api/woo/reports/throughput",
  "params": { "from": "@workspace.from", "to": "@workspace.to" },
  "responsePath": "rows",
  "loadOn": "request",
  "requestLabel": "Show",
  "requestHint": "Every time you open this report, it is recorded."
}
```

`CnWidgetObjectTable`, `CnChartWidget` and `CnStatWidget` all honour it; the labels go through the app's translate.

### A quiet refusal (`refusedLabel`)

A refused read (401 or 403) shows the server's own sentence in a warning card. On a page where not every reader may see every figure, `refusedLabel` in the `endpointSource` block replaces that card with a quiet muted line in the app's own words (through the app's translate): `"refusedLabel": "You have no access to these figures."`. A failed read still shows its error.

### A series the endpoint names (`namePath`)

`series[].namePath` names a series from the endpoint's whole response (before `responsePath`): `{ "name": "Hours", "namePath": "labels.workingHours", "path": "hours" }` reads the series name the endpoint sends, so the legend and tooltip say which clock the numbers are on. `name` is used until the response names one.

### A scaled series (`scale`)

`series[].scale` multiplies each value of that series: `{ "path": "avgWorkingHours", "scale": 0.125 }` draws working hours as eight-hour working days.

## Bar list and matrix

Two chart kinds are drawn as plain rows instead of an ApexCharts canvas, as the boards draw them.

`chartKind: "bar-list"` draws one row per category: the label, a track filled to the value's share of `barMax` (default the largest value), and the value at the end (boards DqDashboard "Zaken per status", DqTermijnen "Op tijd beslist per zaaktype"). When the `dataSource` declares a `drilldown`, each row is a button that opens the drilldown route. `footnote` adds a line under the rows. A `line`, `area` or `bar` chart takes a `footnote` too and draws it under the plot (board DqDoorlooptijd).

```json
{
  "type": "chart",
  "props": {
    "chartKind": "bar-list",
    "barMax": 100,
    "valueFormat": "percent",
    "footnote": "Klik een balk om de zaken te zien",
    "endpointSource": { "url": "/apps/dossiq/api/analytics/on-time", "responsePath": "rows", "labelsPath": "caseType", "series": [{ "name": "Op tijd", "path": "percentage" }] }
  }
}
```

`chartKind: "matrix"` draws one row per series and one column per category, each cell tinted in four steps by its share of the largest value (board DqProcesanalyse "Dagen per fase"). An endpoint with one row per series names them with `rowsPath`, `rowLabelPath` (default `label`) and `rowValuesPath` (default `values`); the columns come from `labelsPath`. `valueFormat: { "name": "number", "suffix": " d" }` reads "9 d". Any object form also takes a `divisor` that divides each value before it is formatted, so amounts stored in euro cents show as euros: `{ "name": "currency-compact", "divisor": 100 }`. A text value in the rows (dossiq sends `"none"` for a phase a case type never passes) stays a text cell, through the host's translate, never "0 d"; a cell without a value shows `emptyCellLabel` when set, and stays blank otherwise.

```json
{
  "type": "chart",
  "props": {
    "chartKind": "matrix",
    "valueFormat": { "name": "number", "suffix": " d" },
    "endpointSource": { "url": "/apps/dossiq/api/analytics/phase-days", "labelsPath": "phases", "rowsPath": "rows", "rowLabelPath": "caseType", "rowValuesPath": "days" }
  }
}
```

A `matrix` can hold text cells: a static `series` whose data are strings, tinted through `colorMap` (`success`, `warning`, `error`, `danger` or a CSS colour). `highlight: { row, column, columnKeys? }` outlines one cell, usually the record's on a detail page: `row` matches a series `key`, its name or its 1-based position; `column` an entry of `columnKeys`, a category label or a 1-based position. Both take tokens (board DqHandhaving, the enforcement matrix):

```json
{
  "chartKind": "matrix",
  "categories": ["Gevolg A: gering", "Gevolg B: matig", "Gevolg C: ernstig", "Gevolg D: zeer ernstig"],
  "series": [
    { "key": "1", "name": "Gedrag 1: welwillend", "data": ["Gesprek", "Gesprek", "Waarschuwing", "Last onder dwangsom"] },
    { "key": "2", "name": "Gedrag 2: onwetend", "data": ["Gesprek", "Waarschuwing", "Last onder dwangsom", "Last onder dwangsom"] }
  ],
  "colorMap": { "Gesprek": "success", "Waarschuwing": "warning", "Last onder dwangsom": "error", "Bestuursdwang en aangifte": "danger" },
  "highlight": { "row": "@object.behaviour", "column": "@object.consequence", "columnKeys": ["A", "B", "C", "D"] }
}
```

A matrix the app keeps as data, one record per cell, is read with `cellSource` instead of written into the manifest, so every install shows its own matrix and the version the app computed with. The records are listed from `register` / `schema` with `filter` (tokens resolved against the record on a detail page; the list waits while a token is unresolved) and laid out by `rowField` and `columnField`, with `valueField` as the cell. Labels come from `rowLabels` / `columnLabels` maps or `rowLabelField` / `columnLabelField`; order from `rowOrder` / `columnOrder`, else `rowOrderField` / `columnOrderField`, else natural order. `valueLabels` maps a stored value to its text; `colorMap` may key on the stored value or the text. `highlight` matches the row key and the column key:

```json
{
  "chartKind": "matrix",
  "cellSource": {
    "register": "<register>",
    "schema": "<cell schema>",
    "filter": { "matrix": "@object.matrixVersion" },
    "rowField": "behaviourRow",
    "columnField": "consequenceColumn",
    "valueField": "interventionStep"
  },
  "colorMap": { "talk": "success", "warning": "warning", "order": "error" },
  "highlight": { "row": "@object.behaviour", "column": "@object.severity" }
}
```

When the matrix sits inside ONE record (an array of cells on a versioned matrix record), add `cellsPath`: the chart reads the first record `filter` finds (else `fallbackFilter`), takes the array at `cellsPath`, keeps the cells that match `cellFilter` (tokens allowed, e.g. one slice of a matrix over three axes), and takes the row and column order from `rowOrderPath` / `columnOrderPath` on that record (board DqHandhaving):

```json
{
  "chartKind": "matrix",
  "cellSource": {
    "register": "dossiq",
    "schema": "lhsMatrix",
    "filter": { "version": "@object.matrixVersion" },
    "fallbackFilter": { "active": true },
    "cellsPath": "cells",
    "cellFilter": { "actorType": "@object.actorType" },
    "rowField": "behaviour",
    "columnField": "severity",
    "valueField": "intervention",
    "rowOrderPath": "behaviourAxis",
    "columnOrderPath": "severityAxis"
  },
  "highlight": { "row": "@object.behaviour", "column": "@object.severity" }
}
```

In the board look a dashboard card holding a bar list or a matrix draws no rule under its title; other cards keep theirs.

## `views` — in-widget display switcher (Wave 3, #91)

An optional `views` array renders a compact pill row above the chart that toggles which named series / value format render — pure display, no series arithmetic (the €/% and hours/% toggles from the Wave-4 evaluation):

```js
views: [
  { key: 'eur', label: '€', series: ['Margin €'], valueFormat: 'currency' },
  { key: 'pct', label: '%', series: ['Margin %'], valueFormat: 'percent' },
]
```

Each entry is `{ key, label?, series?, valueFormat? }`: `series` (an array of series **names**) filters which resolved cartesian series render (a filter that matches nothing falls back to all series, so a typo never blanks the chart; pie-family series have no names to filter on), and `valueFormat` overrides the widget-level `valueFormat` while the view is active. The first view is active by default; fewer than two views render no switcher.

## Value-axis baseline

ApexCharts frames the value axis to the data range by default. For a series like `[7, 6]` that puts 7 at the very top of the plot and 6 at the very bottom, so a difference of **one** reads as a total collapse. `valueAxisBaseline` is the guard against that.

| Value | Behaviour |
| --- | --- |
| `'auto'` (default) | Anchors **bar** and **area** at zero; keeps **line** off zero but widens the window when it gets too narrow to be honest. |
| `'zero'` | Always anchors at zero. |
| `'fit'` | Plain ApexCharts autoscaling. |

The split is not arbitrary. Bar and area encode magnitude by **length and area**, so a truncated baseline makes the mark misstate the ratio — a bar twice as tall must mean twice as much. Line encodes **position**, so it may legitimately sit off zero; there the rule is instead that the visible window must span at least a quarter of the data's magnitude, which stops a 1-in-1000 wiggle from filling the plot.

The ceiling is rounded up to a nice number (7 → 8, 62 → 80, 210 → 250) so the peak is not glued to the top of the plot and the ticks land on round values.

Four cases always fall back to autoscaling, because a zero floor would be wrong, useless, or too low: pie-family charts, any series that goes negative (clamping would crop real values), an empty series, and **stacked** charts (`options.chart.stacked`) — a stacked mark's height is the per-category sum, which exceeds the largest single datapoint, so a ceiling derived from that datapoint would clip the bars. ApexCharts already baselines stacked charts at zero. An explicit `options.yaxis.min` / `max` still wins through the deep-merge.

The baseline applies to every cartesian chart, whether its series are plain numbers alongside `categories` or raw datapoints in the `{x, y}` / `[x, y]` forms. On a horizontal bar chart the bounds move to the x-axis, since ApexCharts flips the axes.

Reach for `'fit'` when the series genuinely lives far from zero — a percentage hovering between 95 and 99, a temperature — where a zero baseline flattens the whole signal into one line. On a dashboard it can be set per widget from the manifest:

```json
{ "type": "chart", "props": { "chartKind": "line", "valueAxisBaseline": "fit" } }
```

## Telling the host what it shows (`data`)

The chart emits `data` with `{ series, categories, labels, total }` once its series are known and on every change; `total` is the sum of its first series. A host that derives values from the chart (a dashboard's calculated fields, an export) listens to it instead of fetching the same data again. Nothing is emitted before there is a series.

## Theming

The chart follows the Nextcloud theme in both light and dark mode, with no configuration. Everything drawn inside the SVG is themed through chart options (`foreColor`, grid, legend and axis label colours all read `var(--color-*)`), and apexcharts' HTML chrome — the hover tooltip, the crosshair axis tooltips, the toolbar menu and its icons — is restyled from the same tokens in the component's stylesheet.

That override is why `options.tooltip.theme` has no visible effect: both apexcharts themes are hardcoded palettes, so either one is wrong in the other mode. The tokens flip themselves, which also covers high-contrast and custom (nldesign) themes.

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `type` | String | `'area'` | Chart type: `'area'`, `'line'`, `'bar'`, `'pie'`, `'donut'`, `'radialBar'`, `'bar-list'`, `'matrix'` |
| `content` | Object | `null` | The widget's stored content; read only in `preview` (`chartKind`, `sampleSeries`, `sampleCategories`, `sampleLabels`). |
| `preview` | Boolean | `false` | Widget picker miniature: draws `content.sampleSeries` as a `content.chartKind` chart (area by default) without toolbar or legend, and sends no request. |
| `selectable` | Boolean | `false` | A slice, bar or bar-list row click emits `select` `{ field, value, label, index }` with the grouped field and the category's raw key. |
| `selected` | Array | `[]` | The raw keys of the categories to show as selected: a ringed, pressed bar-list row or an outlined bar or slice. |
| `series` | Array | `[]` | Data series. Format: `[{ name, data[] }]` for cartesian charts; `number[]` for pie/donut |
| `categories` | Array | `[]` | X-axis category labels (line, area, bar charts) |
| `labels` | Array | `[]` | Segment labels (pie, donut charts) |
| `height` | Number \| String | `250` | Chart height. A number pins pixels; a percentage (`'100%'`) fits the container; `'auto'` derives it from the width |
| `width` | Number \| String | `'100%'` | Chart width (defaults to full container width) |
| `options` | Object | `{}` | Custom ApexCharts options deep-merged with Nextcloud defaults |
| `colors` | Array | `[]` | Color palette — defaults to Nextcloud CSS variable colors |
| `toolbar` | Boolean | `false` | Show/hide the ApexCharts toolbar (zoom, download) |
| `legend` | Boolean | `true` | Show/hide the chart legend |
| `unavailableLabel` | String | `'Chart library not available'` | Text shown when ApexCharts is not installed |
| `dataSource` | Object | `null` | Optional OpenRegister GraphQL block — see [`dataSource`](#datasource--resolving-series--categories-from-openregister) above |
| `horizontal` | Boolean | `false` | Render `type: "bar"` charts horizontally (row bars). An explicit `options.plotOptions.bar.horizontal` still wins. |
| `legendPosition` | String | `''` | Legend placement override: `top \| bottom \| left \| right`. Empty keeps the automatic placement (bottom for pie-family, top otherwise). |
| `legendValues` | Boolean | `false` | Write each slice's value after its name in a pie or donut legend ("Afval 18"), in the value format of the chart. |
| `barMax` | Number | `null` | `bar-list`: the value a full track stands for (100 for percentages); null takes the largest value |
| `matrixLabelWidth` | Number | `null` | `matrix`: the row-label column's width in px; a long label wraps (DqProcesanalyse "Dagen per fase": 240). Null sizes the column to its longest label, at least 120px |
| `matrixColumnMinWidth` | Number | `null` | `matrix`: the smallest width of a value column in px; a matrix with more columns than fit scrolls sideways (DqProcesanalyse heatmap, 28 weeks: 48). Null lets the columns share the width however narrow |
| `footnote` | String | `''` | A line under the chart, through the host's translate: under the rows of a `bar-list` or `matrix`, under the plot of a `line`, `area` or `bar` chart |
| `notice` | Object | `null` | A toned note card under the chart: `{ lead?, text?, values?, labels?, tone? }`. `{name}` in `lead` (bold) and `text` is filled from `values[name]`, a literal or a record token (`@object.<field>`); `labels[name]` (`"rows"`, `"columns"`, `"values"` or a map) turns a key into words. `tone`: info, success, warning, error. Hidden while a value is missing |
| `referenceLines` | Array | `[]` | Dashed horizontal reference lines on the value axis of a line, area or bar chart, such as a norm: `[{ value, label?, color? }]`. The label goes through the host's translate; the colour defaults to the theme's error colour (board DqDoorlooptijd). `valuePath` reads the value from the endpoint answer instead, `{value}` in the label writes it, and a line without a value is not drawn. A target that differs per category takes `values` (a list in category order, or a map from category key to value) or `valuesPath` (that list or map in the endpoint answer): it is drawn as a short line at each category's value on a vertical bar, line or area chart, the label on the last one (board LpCommercial "Prognose per maand"). |
| `categoryFormat` | String | `''` | How date categories read on the x-axis: `month` ("jan") or `month-year` ("jan 2026"), in the user's language, or `week` for ISO week keys ("2026-W40" as "w40"). Categories that are not dates are left as is; a bare year key stays a year. |
| `emptyCellLabel` | String | `''` | `matrix`: the text of a cell without a value ("geen"), through the host's translate. Empty leaves the cell blank |
| `highlight` | Object | `null` | `matrix`: the cell to outline, `{ row, column, columnKeys? }`, tokens such as `@object.behaviour` resolved |
| `cellSource` | Object | `null` | `matrix`: read the cells from records that each hold one cell (`{ register, schema, filter?, rowField, columnField, valueField, … }`), or with `cellsPath` from the cells inside one record, see [Bar list and matrix](#bar-list-and-matrix) |
| `valueAxisBaseline` | String | `'auto'` | How the value axis picks its baseline — see [Value-axis baseline](#value-axis-baseline) below. `auto` anchors bar/area at zero and stops line charts over-zooming; `zero` always anchors at zero; `fit` restores plain ApexCharts autoscaling. |
| `valueFormat` | String \| Object | `null` | Named value formatter applied to the VALUE axis labels AND the tooltip: `"currency"` (Intl currency, 0 decimals), `"currency-compact"` (compact notation, e.g. `€ 1,2K`), `"percent"`. Object form `{ name, currency?, decimals? }` overrides the ISO code (EUR default, guarded) and fraction digits. With `horizontal` bars the formatter moves to the x-axis (the value axis flips). |
| `colorMap` | Object | `null` | Per-category colour map (`{ categoryLabel: cssColor }`) for pie/donut/radialBar slices and bar categories (bars switch to `distributed` rendering so each category gets its colour). Unmapped categories keep the default palette colour. |
| `emptyLabel` | String | `''` | Empty-state message rendered INSTEAD of the chart when the resolved series contain no data points. Empty keeps the pre-existing empty-canvas behaviour. |
| `emptyAction` | Object | `null` | A link under the empty-state message: `{ label, route }`, `route` a URL or a vue-router location, `label` through the host's translate ("Add an invoice"). Null shows the message alone. |
| `endpointSource` | Object | `null` | Endpoint-bound series/labels — see [`endpointSource`](#endpointsource--endpoint-bound-serieslabels-wave-2-91) above. Exactly one of `dataSource` \| `endpointSource`. |
| `views` | Array | `[]` | In-widget display switcher — see [`views`](#views--in-widget-display-switcher-wave-3-91) above. Each entry `{ key, label?, series?, valueFormat? }`. |

All display props are additive (`chart` widget manifest `content` /
`props` keys of the same names pass through CnDashboardPage's dispatcher).

### Slots

| Slot | Description |
|------|-------------|
| `fallback` | Content rendered when ApexCharts is not available |

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnChartWidget.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnChartWidget/CnChartWidget.vue) and update automatically whenever the component changes.

<GeneratedRef />

## Refresh wiring

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `widgetId` | String | `''` | Matches `cn:widget:refresh` event-bus events (broadcast by CnWidgetWrapper's Refresh); on a matching id the chart re-queries its `dataSource`. |
| `barValueAtEnd` | Boolean | `false` | A `bar-list` without a track: each bar as long as its share and its value right after the bar's end (DqProcesanalyse "Doorlooptijd per status"). False keeps the track and the value column. |
| `barListWide` | Boolean | `false` | The wide `bar-list` of a share per category: a 220px label column, a 90px value column, 12px bars 12px apart, and on a subtitled board dashboard card right under the header (DqTermijnen "Op tijd beslist per zaaktype"). False keeps the compact list. |
| `barListAvatars` | Boolean | `false` | A `bar-list` of people: a 28px round avatar with the initials before each label (first letter of the first word and of the next capitalised word), rows 42px apart (LpTeamLead "Werkvoorraad per medewerker"). False draws labels only. |
| `barListFilter` | Boolean | `false` | The `bar-list` of a filtering dashboard (LpDemoDrilldown "Provincies"): 150px labels, 18px bars, rows 32px tall and 4px apart, the chosen row bold with a darker bar instead of a ring, the footnote under a rule. False keeps the compact list. |
| `barListTotal` | String | `''` | A line over a `bar-list` that sums its rows, in the host's words with `{total}` for the bold sum (`'Totaal {total} meldingen'`). With `groupBy.limit` the sum still covers every group. Empty draws no line. |
| `barNorm` | Object | `null` | A norm for a `bar-list`: `{ value?, valuePath?, comparePath?, direction?: 'above'\|'below', tone?: 'warning'\|'error', mark?: boolean }`. A row past the norm draws its bar and value in the tone colour, and each track gets a mark at the norm. `valuePath` reads the norm from the endpoint answer. `comparePath` names a list in the answer, one number per row (a rise in percent beside the counts): each row is judged by that number instead of its drawn value, without a mark. `mark: false` keeps the colouring without the mark. Null draws no norm. |
| `barListWeighted` | Object | `null` | A weighted second bar in each `bar-list` row: `{ factors?, factorsPath?, percent?, label? }`. A row whose key (group key, else label) has a factor gets a solid bar of its value times the factor over the first, faded, bar on the same scale, and the weighted value after its value. `factors` is a map or a list of `{ key\|id\|name\|title, probability\|factor }` (a pipeline's `stages[]`); `factorsPath` reads it from the endpoint answer. With `percent` (default true) 30 means 30 %. `label` is translated with `{value}` filled. Not drawn with `barValueAtEnd`. Null draws the bar list as before. |

The chart also subscribes to `cn:page:refresh`, the channel the **page-level** Refresh action broadcasts on (`CnDashboardPage` / `CnDetailPage`). That one carries no widget id — a page refresh refreshes everything on the page — so a chart placed without a `widgetId` still reloads.

Both channels re-query `dataSource` (the GraphQL, time-bucket, group-by and aggregate paths). They differ on `endpointSource`: the per-widget channel and the ref-callable `refresh()` refetch it, while the page channel leaves it to `useEndpointSource`, which subscribes to `cn:page:refresh` itself. Refetching it twice would issue two HTTP requests, not one — a forced fetch drops the in-flight dedup entry.
