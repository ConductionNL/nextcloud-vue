# Grid Widget System Specification

## Purpose

Provides a set of reusable, self-contained widget components for displaying data in grid-based layouts (dashboards and detail pages). Replaces copy-pasted KPI cards, info grids, relation tables, and status charts across all Conduction apps.

## Requirements

### Requirement: CnKpiWidget renders a KPI card

The `CnKpiWidget` component SHALL render a single KPI metric with an icon circle, formatted value, and label. It MUST accept `value`, `label`, `icon` (MDI component), and `variant` (default|primary|success|warning|error) props. It MUST format values using `format` prop (text|number|currency|percent) with `locale` support.

#### Scenario: KPI renders with number format
- GIVEN a CnKpiWidget with value `1234`, label `"Characters"`, format `"number"`, locale `"nl-NL"`
- WHEN the component renders
- THEN it displays `"1.234"` as the formatted value
- AND displays `"Characters"` as the label
- AND applies the default variant styling

#### Scenario: KPI applies variant styling
- GIVEN a CnKpiWidget with variant `"warning"`
- WHEN the component renders
- THEN the icon circle background uses `var(--color-warning-light)`
- AND the icon color uses `var(--color-warning)`

#### Scenario: KPI navigates on click
- GIVEN a CnKpiWidget with a `route` prop set to `{ name: 'Characters' }`
- WHEN the user clicks the KPI card
- THEN the router navigates to the Characters route

### Requirement: CnInfoWidget renders label-value pairs

The `CnInfoWidget` component SHALL render a responsive grid of label:value pairs. It MUST support two modes: manual (`fields` prop with `{ label, value }` objects) and auto-generated (`object` + `schema` props). It MUST accept `columns` (1|2|3), `includeFields`, and `excludeFields` props.

#### Scenario: Auto-generated from schema
- GIVEN a CnInfoWidget with an `object` and `schema` prop
- WHEN the component renders
- THEN it generates one label:value pair per schema property
- AND uses the schema property `title` as the label (falling back to the key)
- AND uses the object's property value as the value

#### Scenario: Manual fields
- GIVEN a CnInfoWidget with `fields` prop `[{ label: 'Email', value: 'test@example.com' }]`
- WHEN the component renders
- THEN it displays "Email" as the label and "test@example.com" as the value

#### Scenario: Column layout
- GIVEN a CnInfoWidget with `columns` set to `3`
- WHEN the component renders
- THEN the CSS grid uses `repeat(3, 1fr)` for the field layout

### Requirement: CnTableWidget renders data tables with dual sourcing

The `CnTableWidget` component SHALL wrap `CnDataTable` in a card container with a title header, optional "View all" footer, and loading state. It MUST support two data modes: external (`:rows` prop provided) and self-fetch (`:register` + `:schema-id` provided).

#### Scenario: External data mode
- GIVEN a CnTableWidget with `:rows="myData"` and `:columns="myCols"`
- WHEN the component renders
- THEN it passes `myData` as rows to the internal CnDataTable
- AND does NOT make any API calls

#### Scenario: Self-fetch mode
- GIVEN a CnTableWidget with `register="9"`, `schema-id="42"`, and no `rows` prop
- WHEN the component mounts
- THEN it fetches data from `/index.php/apps/openregister/api/objects/9/42`
- AND displays a loading state while fetching
- AND renders the fetched results in the table

#### Scenario: Row limit and view-all
- GIVEN a CnTableWidget with `limit` set to `5` and `view-all-route` set to `{ name: 'Skills' }`
- WHEN there are more than 5 rows
- THEN only 5 rows are displayed
- AND a "View all" link appears in the footer

#### Scenario: Row click navigation
- GIVEN a CnTableWidget with a `row-click-route` function
- WHEN the user clicks a table row
- THEN the router navigates to the route returned by the function

### Requirement: CnChartWidget renders horizontal bar charts

The `CnChartWidget` component SHALL render pure CSS horizontal bar charts without any external chart library. It MUST accept a `data` prop (array of `{ label, value, color? }`) and a `title` prop.

#### Scenario: Horizontal bars render proportionally
- GIVEN a CnChartWidget with data `[{ label: 'Open', value: 75 }, { label: 'Closed', value: 25 }]`
- WHEN the component renders
- THEN "Open" has a bar width of 75% and "Closed" has 25%
- AND each bar shows the label and value count

#### Scenario: Empty state
- GIVEN a CnChartWidget with an empty `data` array
- WHEN the component renders
- THEN it displays the `emptyText` message

### Requirement: Grid layout mixin provides shared 12-column CSS grid

The `gridLayout` mixin SHALL provide a `sortedLayout` computed property, a `widgetGridStyle(item)` method, and the `.cn-grid-layout` CSS class. Both `CnDashboardPage` and `CnDetailPage` MUST use this mixin for grid rendering. The column count SHALL default to 12 but SHALL be overridable: when a resolved column count is supplied, `widgetGridStyle` MUST compute spans against that count instead of a hard-coded 12.

> @e2e exclude unit-tested via jest (utils/validator/loader specs — no browser surface)

#### Scenario: Layout items are sorted and positioned
- GIVEN a layout array with items at various gridX/gridY positions
- WHEN the grid renders
- THEN items are sorted by gridY (ascending) then gridX (ascending)
- AND each item's CSS `grid-column` is set to `(gridX + 1) / (gridX + gridWidth + 1)`

#### Scenario: Responsive breakpoints
- GIVEN a grid layout at viewport width < 600px
- WHEN the grid renders
- THEN all items span the full width (single column)

#### Scenario: Non-default column count
- GIVEN a resolved column count of 8 supplied to the grid
- WHEN the grid renders
- THEN spans are computed against 8 columns, not 12

### Requirement: Widget components are exported from the library barrel

All widget components MUST be exported from `src/components/index.js` and `src/index.js`: the original grid widgets (CnKpiWidget, CnInfoWidget, CnTableWidget, CnChartWidget) AND the dashboard widget catalog moved into the library (its renderer and form pairs, the three widget modals, the sub-editors, the `useWidgetForm` composable and the registry helpers, as listed in the cn-widget-library spec).

#### Scenario: Import from library
- GIVEN an app imports `{ CnKpiWidget, CnTableWidget } from '@conduction/nextcloud-vue'`
- WHEN the app builds with webpack
- THEN the imports resolve successfully

#### Scenario: Import catalog widgets and registry from library
- GIVEN an app imports `{ CnAddWidgetModal, CnLabelWidget, dashboardWidgetRegistry, registerDashboardWidget } from '@conduction/nextcloud-vue'`
- WHEN the app builds
- THEN every catalog widget, modal, sub-editor, composable, and registry helper resolves successfully through the barrel

### Requirement: A notepad widget is typed into in place

The widget registry SHALL carry a `notepad` type whose card is editable
in view mode. Text SHALL be saved after the reader stops typing and on
blur, a "Saved" message SHALL confirm a successful write, and a failed
write SHALL keep the text and say it was not saved. When the card is not
focused its markdown SHALL render.

#### Scenario: A clerk notes a phone number

- GIVEN a start page with a notepad card
- WHEN the clerk clicks in the card, types "Terugbellen mevrouw Jansen 06 12345678" and clicks elsewhere
- THEN the card says Saved
- AND after a reload the line is still there

#### Scenario: A failed save keeps the text

- GIVEN the preferences endpoint answers 500
- WHEN the clerk types a line
- THEN the line stays in the card and the card says it was not saved

### Requirement: A note belongs to the person who wrote it

The notepad text SHALL be stored in the reader's user preferences under a
key naming the dashboard and the widget, and SHALL NOT be stored in the
dashboard layout. Two readers of the same dashboard SHALL each see only
their own note in the same card.

#### Scenario: Two colleagues, one team dashboard

- GIVEN a team dashboard with one notepad card
- WHEN Anna writes "Offerte nakijken" and Bram opens the dashboard
- THEN Bram's card is empty
- AND Anna's card shows her line

### Requirement: A user may add a notepad to their own dashboard

The `notepad` type SHALL declare `userAddable: true`, so a user can add
it from the add-widget list without naming a register or a schema.

#### Scenario: Adding a notepad

- GIVEN a dashboard with `userLayout` enabled
- WHEN the reader opens Add widget
- THEN Notepad is offered and adding it needs no configuration

### Requirement: Widget key resolution composes the built-in, catalog, and consumer registries

`CnWidgetGrid` SHALL resolve a manifest `widgetKey` through one ordered lookup — first the consumer-supplied `cnRegistry` inject, then `BUILT_IN_WIDGETS` (v2 manifest widgets), then the shared `dashboardWidgetRegistry` (catalog widgets), taking the first hit — so a consumer override always wins, the v2 built-ins and the dashboard catalog stay independent registries, and a manifest can reference a catalog widget by its registry `type` key.

#### Scenario: Built-in v2 key resolves first
- WHEN a manifest places `widgetKey: 'object-table'`
- THEN `CnWidgetGrid` resolves it from `BUILT_IN_WIDGETS` as before, unaffected by the catalog

#### Scenario: Catalog key resolves from the dashboard registry
- WHEN a manifest places `widgetKey: 'label'` and `label` exists only in `dashboardWidgetRegistry`
- THEN `CnWidgetGrid` resolves it to `CnLabelWidget` from the dashboard registry

#### Scenario: Consumer override wins
- WHEN an app registers a component for an existing key in its `cnRegistry` inject
- THEN `CnWidgetGrid` resolves that key to the consumer's component, overriding both `BUILT_IN_WIDGETS` and `dashboardWidgetRegistry`

### Requirement: CnWidgetGrid supports an edit-aware draggable body mode

`CnWidgetGrid` SHALL accept an `editable` boolean prop (default `false`). When `editable` is `false` it MUST render the existing CSS grid unchanged, preserving all current behaviour. When `editable` is `true` for the `body` slot, it SHALL mount a GridStack-backed draggable/resizable grid (the same engine used by `CnDashboardGrid`) configured with a column count equal to `resolveSlotColumns(slotName, cnSlotColumns, columns)`, and exactly one layout engine (CSS grid OR GridStack) SHALL be live at a time. The CSS-grid and GridStack render paths MUST be mutually exclusive (`v-if`/`v-else`) so the two layout systems never run simultaneously.

> @e2e exclude grid edit mode — covered by jest mount tests; drag e2e lands in a consuming app's suite

#### Scenario: Default render path is unchanged when not editable
- **WHEN** `CnWidgetGrid` is rendered with `editable` defaulting to `false`
- **THEN** it SHALL render the existing CSS grid
- **AND** no GridStack instance SHALL be created

#### Scenario: Editable body slot mounts GridStack with resolved columns
- **WHEN** `CnWidgetGrid` renders the `body` slot with `editable` set to `true`
- **THEN** it SHALL mount a GridStack instance with column count equal to `resolveSlotColumns(slotName, cnSlotColumns, columns)`
- **AND** the CSS-grid render path SHALL NOT also be present

### Requirement: Drag and resize write geometry back to the working widget entries

When `editable` is `true`, dragging or resizing a widget SHALL write the new `gridX`, `gridY`, `gridWidth`, and `gridHeight` values back into the corresponding widget entry of the editor's working copy, matching the entry by `widget.id` when present and falling back to array index for id-less entries. The written geometry MUST respect the resolved column count so a widget cannot be positioned beyond `resolveSlotColumns(...)`.

> @e2e exclude grid geometry write-back — unit-tested via jest with a GridStack change event

#### Scenario: Resizing a widget updates the working entry by id
- **WHEN** a widget with `id` `"revenue-kpi"` is resized in editable mode
- **THEN** the matching `working` body widget entry's `gridWidth`/`gridHeight` SHALL be updated to the new size
- **AND** the change SHALL be matched by `widget.id`, not by array position

#### Scenario: Geometry stays within the resolved column bound
- **WHEN** a widget is dragged in a `body` slot whose resolved column count is `8`
- **THEN** the written `gridX + gridWidth` SHALL NOT exceed `8`

## Implementation Reality Notes (Added 2026-03-16)

### Current Behavior: How dashboards render today

CnDashboardPage does NOT use CSS Grid. It delegates to CnDashboardGrid, which uses the **GridStack** JavaScript library (`import { GridStack } from 'gridstack'`). GridStack manages widget positioning via absolute pixel positioning, not CSS Grid properties. The grid supports drag-and-drop and resize in edit mode.

The existing KPI system uses **CnKpiGrid** (a responsive CSS grid wrapper with 2/3/4 column support) containing **CnStatsBlock** components (icon + formatted count + variant + breakdown). This is already exported and used across apps.

### Conflict Notes

1. **Requirement "Grid layout mixin provides shared 12-column CSS grid"** — This requirement states the mixin is "extracted from CnDashboardPage." There is nothing to extract: CnDashboardPage uses GridStack, not CSS Grid. The mixin must be **newly created**, not extracted. CnDashboardPage cannot adopt this mixin without losing GridStack drag-and-drop functionality. The mixin should only be used by CnDetailPage (static layout) and potentially future static grid contexts.

2. **Requirement "CnKpiWidget renders a KPI card"** — CnStatsBlock already exists with nearly identical functionality: icon circle, variant colors (default/primary/success/warning/error), formatted count, clickable state, and loading/empty states. The difference is CnStatsBlock lacks `format` (number/currency/percent), `locale`, and `route` props. Consider extending CnStatsBlock rather than creating a duplicate component.

3. **Requirement "CnChartWidget renders horizontal bar charts"** — CnChartWidget already exists as an **ApexCharts wrapper** (supports area, line, bar, pie, donut, radialBar). It is NOT exported from the barrel (bug). The proposed pure CSS bar chart would collide with this existing component name. Recommendation: use a different name (e.g., CnBarChart) or add a CSS-only mode to the existing component.

4. **Barrel export requirement** — The spec correctly identifies missing exports, but underestimates the scope: CnChartWidget, CnDetailCard, CnDetailPage, and CnObjectSidebar are ALL missing from barrel exports currently.

### Missing Accessibility Notes

- **KPI widgets (CnStatsBlock/CnKpiWidget)**: When clickable, should use `role="link"` or be rendered as `<a>` elements (CnStatsBlock already renders as `<a>` when clickable — good). Must have `aria-label` describing the metric for screen readers.
- **Grid layout**: The CSS Grid mixin produces a presentational layout. It should NOT use `role="grid"` (which implies interactive grid navigation). Use no ARIA role or `role="presentation"` on the grid container.
- **Chart widgets**: Pure CSS bar charts should include `role="img"` and `aria-label` with a text summary of the data for screen reader users. Percentage bars need visible or visually-hidden text labels.
- **CnTableWidget**: Inherits CnDataTable accessibility (already uses `<table>` with proper semantics). The wrapper should ensure the title is associated via `aria-labelledby`.

### Requirement: CnWidgetGrid resolves per-slot columns in three layers

`CnWidgetGrid` SHALL resolve its column count in this order: (1) an explicit `columns` prop (Number) when not `null`; (2) `page.config.slotColumns[slotName]` when provided by the parent renderer; (3) the existing `SLOT_COLUMNS` / `getGridColumns(slotName)` default. The `columns` prop SHALL default to `null` and `slotColumns` SHALL be optional, so absent both, the current fixed behaviour (`body`=12, `sidebar`=1) is preserved exactly.

> @e2e exclude unit-tested via jest (utils/validator/loader specs — no browser surface)

#### Scenario: Default behaviour is unchanged
- **WHEN** `CnWidgetGrid` renders a `body` slot with no `columns` prop and no `slotColumns`
- **THEN** it SHALL use 12 columns

#### Scenario: Manifest slotColumns override
- **WHEN** a page declares `config.slotColumns: { "body": 8 }` and the renderer passes it down
- **THEN** the `body` slot grid SHALL use 8 columns

#### Scenario: Prop overrides manifest and default
- **WHEN** `CnWidgetGrid` receives `columns="6"` and a `slotColumns` of 8 for the same slot
- **THEN** it SHALL use 6 columns

### Requirement: Manifest validation enforces the resolved column bound

`validateManifest` SHALL enforce `gridX + gridWidth ≤ resolvedColumns` for each widget, where `resolvedColumns` is derived from the same `slotColumns`/default resolution the renderer uses, instead of a hard-coded 12. A widget that fits the page's resolved columns SHALL pass; one that exceeds them SHALL fail with a message naming the widget, its slot, and the resolved column count.

> @e2e exclude unit-tested via jest (utils/validator/loader specs — no browser surface)

#### Scenario: Widget fits a widened slot
- **WHEN** a page sets `slotColumns: { "body": 16 }` and a body widget has `gridX: 0, gridWidth: 14`
- **THEN** validation SHALL pass

#### Scenario: Widget exceeds the resolved columns
- **WHEN** a body slot resolves to 8 columns and a widget has `gridX: 4, gridWidth: 6`
- **THEN** validation SHALL fail with an error naming the widget and the bound 8
