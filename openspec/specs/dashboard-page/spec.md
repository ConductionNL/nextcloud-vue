---
status: reviewed
---

# CnDashboardPage Specification

## Purpose

`CnDashboardPage` is a top-level dashboard page component that assembles a header, a `CnDashboardGrid`, and widget rendering with automatic widget type detection. It is the dashboard equivalent of `CnIndexPage` — a single component that handles the full dashboard page lifecycle.

---

## Requirements

### Requirement: page header rendering

CnDashboardPage SHALL render a page header containing a title, an optional description, optional header action slots, and an optional edit toggle button.

#### Scenario: header displays title and description

- GIVEN `title` is `'My Dashboard'` and `description` is `'Overview of metrics'`
- WHEN the component renders
- THEN the header shows "My Dashboard" as an `<h2>` heading and "Overview of metrics" as a `<p>` below it

#### Scenario: title hidden when empty

- GIVEN `title` is `''` (empty string)
- WHEN the component renders
- THEN no `<h2>` element is rendered in the header

#### Scenario: description hidden when empty

- GIVEN `description` is `''`
- WHEN the component renders
- THEN no `<p>` element is rendered in the header

#### Scenario: custom header actions via slot

- GIVEN the `#header-actions` slot is provided with a refresh button
- WHEN the component renders
- THEN the slot content appears in the header actions area to the left of the edit toggle button

---

### Requirement: widget type resolution

CnDashboardPage SHALL resolve the widget type for each layout item in the following priority order: (1) tile widget, (2) custom scoped slot, (3) NC Dashboard API widget, (4) registered dashboard-widget-registry kind, (5) unknown fallback. The widget definition is looked up from the `widgets` array using the layout item's `widgetId` field. In addition, CnDashboardPage SHALL provide a reactive `cnWorkspaceContext` bag (a `ref({})`) to all widget descendants — provided unconditionally and starting empty — so widgets can share page-level state (one widget writes a key, sibling widgets read it).

#### Scenario: tile widget detection

- GIVEN a layout item with `widgetId: 'quick-link'` and the matching widget definition has `type: 'tile'`
- WHEN the grid renders that item
- THEN `CnTileWidget` is rendered with tile config extracted from the widget definition (title, icon, iconType, backgroundColor, textColor, linkType, linkValue)

#### Scenario: custom widget via scoped slot

- GIVEN a layout item with `widgetId: 'kpis'` and `#widget-kpis` scoped slot is provided and the widget definition does NOT have `type: 'tile'`
- WHEN the grid renders that item
- THEN the scoped slot content is rendered inside a `CnWidgetWrapper` with `{ item, widget }` as slot props

#### Scenario: NC Dashboard API widget

- GIVEN a layout item with `widgetId: 'weather'` and the widget definition has `itemApiVersions: [1, 2]` and no `#widget-weather` slot exists and type is not `'tile'`
- WHEN the grid renders that item
- THEN `CnWidgetRenderer` is rendered inside a `CnWidgetWrapper`, auto-fetching items from the NC Dashboard API

#### Scenario: registered widget kind

- GIVEN a layout item whose widget definition has a `type` registered in the dashboard widget registry (e.g. `object-list`, `interaction-form`, `kb-search`) and no `#widget-<id>` slot exists and type is not `'tile'`
- WHEN the grid renders that item
- THEN the registry renderer for that `type` is rendered inside a `CnWidgetWrapper` with the widget definition's `content` passed as props

#### Scenario: unknown widget fallback

- GIVEN a layout item with `widgetId: 'mystery'` and no matching slot, no registered kind, no `itemApiVersions`, and type is not `'tile'`
- WHEN the grid renders that item
- THEN a `CnWidgetWrapper` is rendered containing the `unavailableLabel` text

#### Scenario: workspace context provided to widgets

- GIVEN any dashboard page
- WHEN it renders
- THEN a reactive `cnWorkspaceContext` bag MUST be provided to descendants so a widget can `inject('cnWorkspaceContext')` and read/write shared page state
- AND a page whose widgets never touch the bag MUST behave identically to before (the bag stays empty and inert)

### Requirement: widget wrapper metadata pass-through

CnDashboardPage SHALL pass widget metadata from both the widget definition and the layout item to the `CnWidgetWrapper` for custom and NC API widgets.

#### Scenario: widget title from definition

- GIVEN a widget definition with `title: 'Popular Terms'` and no `customTitle` on the layout item
- WHEN the widget renders
- THEN `CnWidgetWrapper` receives `title: 'Popular Terms'`

#### Scenario: custom title override from layout item

- GIVEN a widget definition with `title: 'Popular Terms'` and the layout item has `customTitle: 'Top Searches'`
- WHEN the widget renders
- THEN `CnWidgetWrapper` receives `title: 'Top Searches'` (customTitle takes precedence)

#### Scenario: icon and button pass-through

- GIVEN a widget definition with `iconUrl: '/icon.svg'`, `iconClass: 'icon-calendar'`, and `buttons: [{ text: 'More', link: '/more' }]`
- WHEN the widget renders
- THEN `CnWidgetWrapper` receives the corresponding `iconUrl`, `iconClass`, and `buttons` props

#### Scenario: showTitle controlled by layout item

- GIVEN a layout item with `showTitle: false`
- WHEN the widget renders
- THEN `CnWidgetWrapper` receives `showTitle: false` and the widget header is hidden

#### Scenario: styleConfig pass-through

- GIVEN a layout item with `styleConfig: { backgroundColor: '#f0f0f0', borderStyle: 'solid', borderWidth: 2 }`
- WHEN the widget renders
- THEN `CnWidgetWrapper` receives the `styleConfig` and applies the corresponding CSS styles

---

### Requirement: GridStack grid layout

CnDashboardPage SHALL delegate widget positioning to `CnDashboardGrid`, which uses the GridStack library to render widgets in a configurable column-based grid.

#### Scenario: grid uses configured columns and cell height

- GIVEN `columns` is `12` and `cellHeight` is `80`
- WHEN the grid initializes
- THEN GridStack is initialized with `column: 12` and `cellHeight: 80`

#### Scenario: grid positions widgets according to layout

- GIVEN a layout with items at `{ gridX: 0, gridY: 0, gridWidth: 6, gridHeight: 3 }` and `{ gridX: 6, gridY: 0, gridWidth: 6, gridHeight: 3 }`
- WHEN the grid renders
- THEN two widgets appear side by side, each occupying half the 12-column grid

#### Scenario: grid margin applied

- GIVEN `gridMargin` is `12`
- WHEN the grid renders
- THEN GridStack uses a 12px margin between grid cells

---

### Requirement: drag-and-drop editing

CnDashboardPage SHALL support a drag-and-drop edit mode that allows users to reposition and resize widgets in the grid.

#### Scenario: edit button toggles edit mode on

- GIVEN `allowEdit` is `true` and the dashboard is in view mode
- WHEN the user clicks the edit button (shows Pencil icon and `editLabel` text)
- THEN the grid becomes editable (drag and resize enabled), the button changes to a primary button with Check icon and `doneLabel` text, and `@edit-toggle(true)` is emitted

#### Scenario: done button exits edit mode

- GIVEN the dashboard is in edit mode
- WHEN the user clicks the done button
- THEN the grid becomes read-only (drag and resize disabled), the button changes back to secondary with Pencil icon, and `@edit-toggle(false)` is emitted

#### Scenario: edit button hidden when not allowed

- GIVEN `allowEdit` is `false`
- WHEN the component renders
- THEN no edit/done toggle button is shown in the header

#### Scenario: drag repositions widget

- GIVEN the grid is in edit mode
- WHEN the user drags a widget from `{ gridX: 0, gridY: 0 }` to `{ gridX: 3, gridY: 2 }`
- THEN `@layout-change` is emitted with the updated layout array reflecting the new position

#### Scenario: resize changes widget dimensions

- GIVEN the grid is in edit mode
- WHEN the user resizes a widget from `{ gridWidth: 6, gridHeight: 3 }` to `{ gridWidth: 8, gridHeight: 4 }`
- THEN `@layout-change` is emitted with the updated layout array reflecting the new dimensions

---

### Requirement: layout persistence via props and events

CnDashboardPage SHALL receive layout data via the `layout` prop and emit changes via `@layout-change`, enabling the parent to persist layout state however it chooses (app config, OpenRegister objects, etc.).

#### Scenario: layout loaded from saved state

- GIVEN the parent passes a previously saved `layout` array with 4 items
- WHEN the component renders
- THEN 4 widgets appear in the grid at their saved positions

#### Scenario: layout change emitted on drag or resize

- GIVEN the grid is in edit mode and a widget is moved
- WHEN GridStack fires a change event
- THEN `@layout-change` is emitted with the full updated layout array (all items, not just the changed one)

#### Scenario: layout sync when items added externally

- GIVEN the parent adds a new item to the `layout` prop
- WHEN the layout watcher triggers
- THEN CnDashboardGrid calls `grid.makeWidget()` to register the new DOM element with GridStack

#### Scenario: layout sync when items removed externally

- GIVEN the parent removes an item from the `layout` prop
- WHEN the layout watcher triggers
- THEN CnDashboardGrid calls `grid.removeWidget()` to unregister the removed element from GridStack

---

### Requirement: NC Dashboard Widget API integration

CnDashboardPage SHALL support rendering Nextcloud Dashboard API widgets (v1 and v2) via the `CnWidgetRenderer` component, which fetches widget items from the OCS endpoint.

#### Scenario: v2 API preferred over v1

- GIVEN a widget definition with `itemApiVersions: [1, 2]`
- WHEN CnWidgetRenderer loads items
- THEN it fetches from `/apps/dashboard/api/v2/widget-items` (v2 is preferred when available)

#### Scenario: v1 API fallback

- GIVEN a widget definition with `itemApiVersions: [1]`
- WHEN CnWidgetRenderer loads items
- THEN it fetches from `/apps/dashboard/api/v1/widget-items`

#### Scenario: auto-refresh for NC widgets

- GIVEN a widget definition with `reloadInterval: 300` (5 minutes)
- WHEN the widget is mounted
- THEN items are loaded immediately, and a `setInterval` is created to reload items every 300 seconds

#### Scenario: auto-refresh cleanup on destroy

- GIVEN a widget with an active auto-refresh interval
- WHEN the component is destroyed
- THEN `clearInterval` is called to prevent memory leaks

#### Scenario: NC widget loading via useDashboardView

- GIVEN `useDashboardView` is called with `includeNcWidgets: true`
- WHEN the composable initializes
- THEN it fetches widget definitions from `/apps/dashboard/api/v1/widgets` and merges them with app-defined widgets

---

### Requirement: empty state

CnDashboardPage SHALL display an empty state when no widgets are configured in the layout.

#### Scenario: default empty state

- GIVEN `layout` is an empty array and no `#empty` slot is provided
- WHEN the component renders
- THEN `NcEmptyContent` is shown with a `ViewDashboardOutline` icon and the `emptyLabel` text

#### Scenario: custom empty state via slot

- GIVEN `layout` is empty and `#empty` slot is provided with custom content
- WHEN the component renders
- THEN the slot content is rendered instead of the default `NcEmptyContent`

#### Scenario: loading state takes precedence

- GIVEN `loading` is `true` and `layout` is empty
- WHEN the component renders
- THEN `NcLoadingIcon` is shown instead of the empty state

---

### Requirement: responsive grid columns

CnDashboardPage SHALL support configurable grid columns via the `columns` prop, allowing dashboards to use different grid densities.

#### Scenario: 12-column default grid

- GIVEN `columns` is not specified
- WHEN the grid renders
- THEN GridStack uses 12 columns (the default)

#### Scenario: custom column count

- GIVEN `columns` is `6`
- WHEN the grid renders
- THEN GridStack uses 6 columns, and layout items with `gridWidth: 6` span the full width

---

### Requirement: NL Design theming

CnDashboardPage SHALL use only Nextcloud CSS variables for all visual styling, ensuring automatic compatibility with NL Design System themes applied by the nldesign app.

#### Scenario: description text uses theme color

- GIVEN an NL Design theme is active that overrides `--color-text-maxcontrast`
- WHEN the dashboard renders
- THEN the description text uses the themed color value

#### Scenario: widget wrapper uses theme border color

- GIVEN an NL Design theme is active
- WHEN a widget wrapper renders with default styling
- THEN borders use `var(--color-border)` and backgrounds use `var(--color-main-background)`

#### Scenario: grid placeholder uses theme primary color

- GIVEN the grid is in edit mode and the user drags a widget
- WHEN the drag placeholder appears
- THEN its background uses `var(--color-primary-element-light)` and its border uses `var(--color-primary-element)`

---

### Requirement: props have safe defaults

All props SHALL have default values so existing consumers are not broken when new props are added.

#### Scenario: minimal props render without error

- GIVEN only `widgets` and `layout` are provided
- WHEN the component renders
- THEN it uses default values: `title` (`''`), `description` (`''`), `loading` (`false`), `allowEdit` (`false`), `columns` (`12`), `cellHeight` (`80`), `gridMargin` (`12`), `editLabel` (`'Edit'`), `doneLabel` (`'Done'`), `emptyLabel` (`'No widgets configured'`), `unavailableLabel` (`'Widget not available'`)

#### Scenario: label props enable translation

- GIVEN `editLabel` is `'Bewerken'` and `doneLabel` is `'Klaar'` and `emptyLabel` is `'Geen widgets geconfigureerd'`
- WHEN the component renders in Dutch
- THEN all UI strings display in Dutch without the component importing any translation function

---

### Requirement: events API

CnDashboardPage SHALL emit the following events to enable parent components to react to user interactions.

#### Scenario: layout-change event

- GIVEN the grid is in edit mode and a widget is moved
- WHEN GridStack fires a change event
- THEN `@layout-change` is emitted with the full updated layout array as payload

#### Scenario: edit-toggle event

- GIVEN `allowEdit` is `true`
- WHEN the user clicks the edit/done button
- THEN `@edit-toggle` is emitted with `true` (entering edit mode) or `false` (leaving edit mode)

---

### Requirement: widget add and remove in edit mode

The `useDashboardView` composable SHALL support adding and removing widgets from the dashboard layout.

#### Scenario: add widget at next available position

- GIVEN the composable's `addWidget('chart')` is called with no position override
- WHEN the function executes
- THEN a new layout item is appended with `widgetId: 'chart'`, `gridX: 0`, `gridY` set to the bottom of the current layout, `gridWidth: 6`, `gridHeight: 3`, and a unique auto-incremented `id`

#### Scenario: add widget at specific position

- GIVEN `addWidget('chart', { gridX: 6, gridY: 0, gridWidth: 4, gridHeight: 2 })` is called
- WHEN the function executes
- THEN a new layout item is appended at the specified position with the specified dimensions

#### Scenario: remove widget by layout item ID

- GIVEN the layout contains an item with `id: 5`
- WHEN `removeWidget(5)` is called
- THEN the item with `id: 5` is removed from the layout and `saveLayout` is called (if configured)

#### Scenario: available widgets computed

- GIVEN `widgets` contains 8 definitions and `layout` contains 6 items referencing 6 of them
- WHEN `availableWidgets` is accessed
- THEN it returns the 2 widget definitions not currently placed on the dashboard

---

### Requirement: accessibility

CnDashboardPage SHALL provide accessible markup and controls for keyboard and screen reader users.

#### Scenario: edit button has accessible label

- GIVEN `allowEdit` is `true`
- WHEN the edit button renders
- THEN it is a standard `NcButton` with visible text (`editLabel` or `doneLabel`) and an icon, providing both visual and screen reader context

#### Scenario: header uses semantic heading

- GIVEN `title` is `'Dashboard'`
- WHEN the header renders
- THEN the title is wrapped in an `<h2>` element for proper document outline

#### Scenario: empty state uses NcEmptyContent

- GIVEN `layout` is empty
- WHEN the empty state renders
- THEN `NcEmptyContent` is used, which provides proper ARIA attributes for the empty state message

---

### Requirement: date-range pills control

CnDashboardPage SHALL support a `dateRange.control` option with values `'picker'` (default) and `'pills'`. When `control` is `'pills'` and the date-range header is shown, CnDashboardPage SHALL render a compact segmented toggle-button row (one pill per preset, excluding the manual `custom` preset) instead of the `CnDateRangePicker`, and SHALL render the pill row as an accessible toggle group (`role="group"` with an accessible label, and `aria-pressed` reflecting the active preset on each pill). Clicking a pill SHALL resolve the preset to a `{ from, to, preset }` window and forward it to the same range-change handler the picker uses, so the active pill drives the identical shared `currentRange` / `cnDashboardDateRange` state. When `control` is omitted or any value other than `'pills'`, CnDashboardPage SHALL render the existing `CnDateRangePicker`. When a `custom` preset exists in the preset list, the pills row SHALL additionally expose a de-emphasised "Custom range" popover pill carrying from/to inputs.

#### Scenario: pills mode renders the pill row instead of the picker

- GIVEN `dateRange: { enabled: true, control: 'pills', presets: [week, month, quarter, custom], default: { preset: 'month' } }`
- WHEN the dashboard renders the date-range header
- THEN a pill toggle group is rendered with one pill per non-`custom` preset
- AND the `CnDateRangePicker` (select + two date inputs) is NOT rendered

#### Scenario: control omitted keeps the default picker

- GIVEN `dateRange: { enabled: true, presets: [...] }` with no `control`
- WHEN the dashboard renders the date-range header
- THEN the `CnDateRangePicker` is rendered and no pill toggle group appears

#### Scenario: the active preset pill is marked aria-pressed

- GIVEN pills mode with the current range preset `month`
- WHEN the pill row renders
- THEN the `month` pill has `aria-pressed="true"` and every other pill has `aria-pressed="false"`

#### Scenario: clicking a pill changes the shared range

- GIVEN pills mode with the current preset `month`
- WHEN the user clicks the `quarter` pill
- THEN the shared range resolves to the `quarter` window, a `date-range-change` event is emitted with `preset: 'quarter'`, and the `quarter` pill becomes `aria-pressed="true"`

#### Scenario: custom-range popover pill present when a custom preset exists

- GIVEN pills mode whose preset list includes a `custom` entry
- WHEN the pill row renders
- THEN a de-emphasised "Custom range" popover pill is rendered (carrying from/to inputs) in addition to the per-preset pills

### Requirement: card-fit registry widgets

A dashboard-widget-registry entry MAY declare `card: true` to mark its renderer as a self-contained card surface (a single KPI / gauge / delta tile). When CnDashboardPage renders a registry widget whose entry is flagged `card: true`, it SHALL render the widget `flush` (no `CnWidgetWrapper` content padding) and apply a `cn-dashboard-page__card-fit` class that switches the wrapper content area to a centred, non-scrolling layout (`overflow: hidden`, vertically centred, comfortable padding) so the card sizes to its tile without an inner scrollbar. A registry widget whose entry is NOT flagged `card` SHALL be rendered with the default (scrollable, padded) wrapper content area, unchanged. The `stat`, `gauge`, and `delta` built-in registry widgets SHALL be flagged `card: true`.

#### Scenario: a card widget is rendered flush and centred

- GIVEN a layout item whose widget definition `type` resolves to a registry entry with `card: true` (e.g. `stat`, `gauge`, `delta`)
- WHEN the grid renders that item
- THEN the `CnWidgetWrapper` is rendered `flush` with the `cn-dashboard-page__card-fit` class, and its content area does not scroll

#### Scenario: a non-card registry widget keeps the default wrapper

- GIVEN a layout item whose widget definition `type` resolves to a registry entry without the `card` flag
- WHEN the grid renders that item
- THEN the `CnWidgetWrapper` is rendered without the `cn-dashboard-page__card-fit` class and keeps its default scrollable, padded content area

### Requirement: A conditional widget waits in its own cell

CnDashboardPage SHALL NOT hold up the grid while widget `visibleWhen` predicates are evaluated. In live mode the grid
SHALL render at once. A widget whose non-workspace `visibleWhen` has no verdict yet SHALL keep its cell and show its
wrapper with `loading` true and the widget's resolved placeholder (widget-placeholder), without a status of its own;
every other widget SHALL render as usual. When the verdict arrives the widget SHALL show if it is met, or leave its
cell (the rest close up) if it is not. A workspace condition is answered at once and is never pending; edit mode shows
every widget and has nothing pending. (Decision 27 Nov 2026: no widget holds up the first render of a dashboard; this
replaces holding the grid's first paint until the predicates settle. Decision 27 Nov 2026: a waiting widget shows its
declared shape, not "Loading…".)

#### Scenario: the grid renders while a banner's condition is being read

- GIVEN a dashboard with a banner whose `visibleWhen` reads an endpoint, and a neighbouring widget
- WHEN the page renders and the endpoint has not answered yet
- THEN the grid is shown, the neighbour renders, and the banner's cell shows the banner's placeholder shape

#### Scenario: an unmet verdict gives the cell up when it arrives

- GIVEN the banner's cell shows its placeholder
- WHEN the endpoint answers a value that does not meet the condition
- THEN the banner's cell leaves and the neighbour moves up

### Requirement: Each widget waits in its declared shape

CnDashboardPage SHALL pass every widget's resolved placeholder (widget-placeholder) to its `CnWidgetWrapper` and SHALL
hold that wrapper's `loading` true from first render until the widget's renderer emits `loaded`, or until its first
render completes for a renderer that does not emit `loaded`. An error SHALL end the wait; the widget then shows its
error state.

#### Scenario: A list widget shows rows until its items arrive

- GIVEN a dashboard with an `object-table` widget whose source answers after 2 seconds
- WHEN the page renders
- THEN the widget shows its title and rows until the items arrive, then the table in the same cell

#### Scenario: A KPI widget shows a counter shape

- GIVEN a dashboard with a `stat` widget, declared `counter` in the registry
- WHEN the page renders before its value has arrived
- THEN the widget shows a number block and a label line

### Requirement: One status line announces the page's loading

CnDashboardPage SHALL render one visually hidden element with `role="status"` that reads "Widgets are loading" while any
widget in the viewport is loading, and "All widgets loaded" once when the last of them has loaded, and is then emptied.
Its text SHALL change at most once every 2 seconds. No widget SHALL announce its own loading.

#### Scenario: A screen reader hears the page, not every widget

- GIVEN Fatima uses a screen reader and opens a dashboard with six widgets that fetch
- WHEN the widgets load
- THEN she hears "Widgets are loading" and later "All widgets loaded", once each
- AND no placeholder is read

### Requirement: A dashboard reads its widgets again on a timer

A dashboard page with `autoRefresh` SHALL fire `cn:page:refresh` every `intervalSeconds` (default 300) while it is
mounted and SHALL stop when it unmounts. The widgets read again in place: the page MUST NOT reload and the scroll
position MUST stay. With `button` (default true) the header SHALL offer a refresh button that fires it at once and is
busy (spinning, disabled) until the reads handed to `waitUntil` land, 15 seconds at most. A page without `autoRefresh`
SHALL add no timer and no button.

#### Scenario: New work arrives on its own
- **GIVEN** My work with `autoRefresh: true` open
- **WHEN** 5 minutes pass
- **THEN** every data widget reads again, and the page is not reloaded

#### Scenario: Refresh now
- **GIVEN** My work with `autoRefresh: true`
- **WHEN** the user clicks the refresh button
- **THEN** the widgets read at once and the button spins until they answer

### Requirement: A dashboard says when its data may be outdated

A page refresh SHALL count as failed when a read handed to `waitUntil` answers `false`, rejects, or does not land
within 15 seconds; otherwise its time SHALL become the last good read. When the last refresh failed and the last good
read is older than `staleAfterSeconds` (default 600), the page SHALL show "Data may be outdated. Last updated: <time>"
with a Retry button; the widgets stay as they are. A good read SHALL remove the warning.

#### Scenario: The connection dropped
- **GIVEN** the reads have failed for 11 minutes
- **WHEN** the user looks at My work
- **THEN** the warning names the time of the last good read and offers "Retry"

### Requirement: The board dashboard header keeps its actions on the title row

Under the board look CnDashboardPage SHALL draw its header actions on the title's row, right-aligned, and its breadcrumb trail and description (with a period group or page filters on that line) under both, at the header's full width. The title column SHALL NOT shrink below its longest word; the actions SHALL wrap their buttons first. Without the board look the header SHALL render as before.

#### Scenario: Termijnen at 860px

- **GIVEN** a board dashboard "Termijnbewaking" with two header actions and the description "Week 41 · alle teams" followed by a segmented period group
- **WHEN** it renders 860px wide
- **THEN** the actions sit on the title's row, and the description and the period group sit on one line under them, as wide as the header

### Requirement: A board KPI row tile has the board's inset

Under the board look a stacked stat tile in the `kpiRow` SHALL sit 18px 20px inside its card, with no further padding from the card-fit cell. Tiles in the grid SHALL keep the card-fit padding.

#### Scenario: Lopende termijnen

- **GIVEN** a board dashboard whose `kpiRow` holds the stacked stat tile "Lopende termijnen"
- **WHEN** it renders
- **THEN** the label sits at most 24px from the tile's top and between 18px and 24px from its left edge

### Requirement: A page filter as a segmented group on the description line

A page filter with `control: "segmented"` SHALL render as a compact CnSegmentedControl, its option labels and its name through the host translate, and SHALL write the picked value into the workspace context as a select does. With `placement: "description"` the group SHALL sit on the description line, after the description and any period group; without it, or when the header is hidden, it SHALL sit in the filter row. An endpoint source's `responsePath` SHALL resolve `@workspace.<key>` tokens, and a token without a value SHALL block the read.

#### Scenario: Mean or median

- **GIVEN** a dashboard with the description "Alle zaaktypen", a page filter `measure` (Gemiddeld, Mediaan; `control: "segmented"`, `placement: "description"`) and a matrix whose `responsePath` is `phaseDays.@workspace.measure`
- **WHEN** the user presses Mediaan
- **THEN** the matrix reads `phaseDays.median` from the same response, without a second request

### Requirement: A dashboard card header action dispatches through the page

A dashboard card's header action SHALL run through the page's provided action dispatcher when there is one, so an
`open-modal` action opens the app's registry dialog, and SHALL dispatch with the page's router when there is none.

#### Scenario: DqCatalogus

- **GIVEN** the Marketplace card with `headerActions: [{ label: "Import", action: { type: "open-modal", target: "CaseTypeImportDialog" } }]`
- **WHEN** the person clicks Importeren
- **THEN** the case type import dialog opens

### Requirement: A dashboard widget receives only the content keys it declares

CnDashboardPage SHALL bind a registry widget's content keys as props only when the widget's renderer declares them,
and SHALL always pass the whole content as `content`. A renderer with `inheritAttrs: false` SHALL keep receiving every
key. An undeclared key SHALL NOT reach the renderer's root. When the renderer declares neither the key nor `content`, the
page SHALL warn once per widget type and key outside production.

#### Scenario: An undeclared key cannot override a computed value

- **GIVEN** a widget whose root component gets a label the widget computes
- **AND** the widget's content carries a `label` the widget does not declare
- **THEN** the root shows the computed label

#### Scenario: A key that reaches nothing is warned about

- **GIVEN** a widget that declares neither `content` nor `label`
- **AND** its content carries a `label`
- **THEN** the console warns once, outside production, that `label` is not passed to that widget type

#### Scenario: A declared key still arrives

- **GIVEN** a tabs widget whose content sets `showActions: false` and `ariaLabel: "Bank"`
- **THEN** the widget's `showActions` prop is false and its `content` holds both keys
- **AND** the tab strip is named "Bank" and the widget's root element carries no aria-label

#### Scenario: A widget that forwards its attributes

- **GIVEN** a widget with `inheritAttrs: false`
- **THEN** it receives every content key, as before

### Requirement: The header subtitle can lead with a label or the date

With `greeting: { label }` CnDashboardPage SHALL render the subtitle as the label through the host translate function,
today's date written out in the user's locale and the translated description when set, joined by " · ". With
`greeting: "date"` it SHALL lead with the date, its first letter upper case, followed by the description. A label
object with an empty label SHALL leave the description alone, as without `greeting`.

#### Scenario: A label in place of the greeting

- **GIVEN** `greeting: { label: "Customer contact" }`, a translation "Klantcontact" and the description "available for calls"
- **WHEN** the page renders
- **THEN** the subtitle reads "Klantcontact · <date> · available for calls" and holds no greeting

#### Scenario: The date alone

- **GIVEN** `greeting: "date"` and the description "nine items are with you"
- **WHEN** the page renders
- **THEN** the subtitle starts with the capitalised date and ends with " · nine items are with you"

### Requirement: Board cards line up with the page edge

Under the board look CnDashboardPage SHALL offset its grid by the grid margin on both inline sides, so the left edge of
the leftmost card equals the left edge of the KPI row and the right edge of the rightmost card equals its right edge,
at desktop and phone widths. Without the board look the grid SHALL keep its position.

#### Scenario: Desktop

- **GIVEN** the board look, a KPI row and two side-by-side cards at 1280px
- **WHEN** the page renders
- **THEN** the first card starts at the KPI row's left edge and the last ends at its right edge

### Requirement: A user arranges the page in a side panel

With `layoutPanel: true` CnDashboardPage SHALL draw an "Arrange page" header button that opens and closes a side
panel listing the grid's sections (the KPI row left out) in reading order, each with a checkbox (shown or hidden) and a
handle that moves it by drag or by the arrow keys. "Save layout" SHALL store the order and the hidden sections per user
through the user layout store and close the panel; the n-th section in the new order takes the column, row and width of
the n-th section in the old order. A hidden section SHALL NOT be drawn. "Back to default" SHALL reset the user layout.
Without the key the page SHALL draw no button and make no layout request.

#### Scenario: Reorder and hide

- **GIVEN** `layoutPanel: true` and the sections Urgent (0,0), Appointments (8,0) and Waiting on me (0,3)
- **WHEN** the user saves Waiting on me, Urgent, then Appointments hidden
- **THEN** Waiting on me is stored at (0,0), Urgent at (8,0), Appointments with `hidden: true`, and the grid draws Waiting on me and Urgent only

### Requirement: A section the page locks stays shown

A dashboard page with `layoutPanel` SHALL accept `layoutPanelLocked`, a list of widget ids. The layout panel SHALL list
those sections with their checkbox checked and disabled and the state "Always shown"; the user MAY still move them.
Saving SHALL NOT store a locked section as hidden, and the page SHALL draw a locked section even when the user's stored
layout marks it hidden. A page without `layoutPanelLocked` SHALL behave as before.

#### Scenario: The work list cannot be switched off
- **GIVEN** My work with `layoutPanel: true` and `layoutPanelLocked: ["my-answer-today"]`
- **WHEN** the user opens Arrange page
- **THEN** "Answer today" reads "Always shown" and its checkbox cannot be cleared
- **AND** the user can still move it up or down

#### Scenario: An older record that hid a locked section
- **GIVEN** a stored layout that marks `my-answer-today` hidden, saved before the page locked it
- **WHEN** the page renders
- **THEN** "Answer today" is drawn

### Requirement: Per-user layout opt-in

When a dashboard page declares `config.userLayout: true`, `CnDashboardPage`
SHALL load the current user's stored layout for that page before the first
grid render and SHALL merge it over the manifest layout. A page without the
key SHALL make no layout request and SHALL behave as before.

#### Scenario: Stored layout wins over manifest geometry

- **GIVEN** a page with `userLayout: true` and a stored record moving widget `kpis` to `x: 6`
- **WHEN** the page renders
- **THEN** `kpis` renders at `x: 6` and every widget without a stored entry renders at its manifest position

#### Scenario: Admin removal wins over the user record

- **GIVEN** a stored record for widget `old` that the manifest no longer declares
- **WHEN** the page renders
- **THEN** `old` does not render and no fallback wrapper appears for it

#### Scenario: Opt-out is inert

- **GIVEN** a dashboard page without `userLayout`
- **WHEN** it renders
- **THEN** no request to the user layout endpoint is made

@e2e include Render a dashboard page with `userLayout: true` and a seeded user record; assert the moved widget's grid position; render the same page without the key; assert no layout request.

### Requirement: User layout saved and reset

Leaving edit mode SHALL save the layout once for the current user. Dragging
SHALL NOT save. A "Reset layout" action in edit mode SHALL delete the user's
record and re-render the manifest layout.

#### Scenario: One save per edit session

- **GIVEN** edit mode with three drags
- **WHEN** the user leaves edit mode
- **THEN** exactly one PUT carries the final geometry

#### Scenario: Reset returns to the manifest

- **GIVEN** a stored user record
- **WHEN** the user chooses "Reset layout"
- **THEN** the record is deleted and the grid shows the manifest layout

@e2e include Enter edit mode, drag a widget twice, leave edit mode; assert one PUT; choose Reset layout; assert the manifest geometry.

### Requirement: User picks from the catalog and presets

In edit mode with `userLayout: true`, the add-widget picker SHALL list the
registered widget kinds marked `userAddable: true` and the presets declared in
`config.userWidgets[]`. A saved-view preset SHALL list the user's saved views
and bind the chosen one to an `object-list` widget. A tasks preset SHALL add an
`object-list` filtered to `assignee: @me`.

#### Scenario: Saved view becomes a widget

- **GIVEN** the picker and a user with a saved view "Overdue, my desk"
- **WHEN** the user adds the saved-view preset and picks that view
- **THEN** an `object-list` widget bound to that view's query and columns is added to the grid

#### Scenario: Non-addable kinds stay hidden

- **GIVEN** a registry kind without `userAddable`
- **WHEN** the picker opens
- **THEN** that kind is not listed

@e2e include Open the picker in edit mode; add the saved-view preset bound to a fixture view; assert the new widget lists that view's rows.

### Requirement: A dashboard header counts the user's unread notifications of the app

A dashboard page with `notificationsBadge` (`true` for its own app, or an app id) SHALL show in its header the number of
the signed-in user's unread Nextcloud notifications of that app, read from the notifications OCS API. Clicking the badge
SHALL list them, newest first, each with its icon, summary, relative time and link. With no unread notification of the
app, or without the notifications app, the page SHALL show no badge. A page refresh SHALL read the count again.

#### Scenario: Two unread assignments
- **GIVEN** two pipelinq notifications and one files notification are unread for the agent
- **WHEN** the agent opens My work with `notificationsBadge: true`
- **THEN** the header badge shows 2

#### Scenario: Nothing unread
- **GIVEN** the agent has no unread pipelinq notification
- **WHEN** the agent opens My work
- **THEN** no badge is shown

### Requirement: Opening a notification marks it read

Opening a notification from the list SHALL dismiss it through the notifications OCS API, lower the count, and open its
link. When the dismissal fails the link SHALL still open.

#### Scenario: Reading one lowers the count
- **GIVEN** the badge shows 2
- **WHEN** the agent opens the list and clicks one notification
- **THEN** its item opens, the notification is dismissed, and the badge shows 1

### Requirement: A dashboard table shows a referenced object's label

An `object-table` column with `labelField` or `resolve` and no cell `widget` SHALL show the label of the object its
value references: `resolve.labelField`, else `labelField`, else `name`, then the store's usual fallbacks. The target
SHALL be `resolve.register` / `resolve.schema` when given, else the register and schema the source schema's `$ref` names
for that property. Without a target the column SHALL show the raw value. Any other column SHALL render as before.

#### Scenario: The customer named by resolve

- **GIVEN** a column `{ "key": "customerId", "labelField": "legalName", "resolve": { "register": "shillinq", "schema": "CustomerMaster" } }`
- **WHEN** an invoice row holds a customer id
- **THEN** the cell reads the customer's `legalName`, not the id

#### Scenario: The target read off the schema

- **GIVEN** a column `{ "key": "payerId", "labelField": "legalName" }` and the invoice schema's `payerId` has a `$ref`
- **WHEN** the table renders
- **THEN** the cell reads the referenced object's `legalName`

### Requirement: A tabs widget on a dashboard renders the widgets its tabs name

A dashboard page SHALL give a container widget (registry `container: true`) the page's widget definitions, those of
the chosen view included, the consumer registry and the page's surface. Each tab SHALL render the widget its
`widgetId` names, and every widget of a `widgetIds` stack. A tab with `countFrom: "widget"` SHALL count the child's
list, read from `content.register` / `content.schema` / `content.filter` or from `content.source`. A child SHALL
resolve its renderer as the dashboard grid does (the type as written before its alias). A leaf widget SHALL receive
none of these bindings.

#### Scenario: Two tabs over two tables

- **GIVEN** a dashboard with a `tabs` widget whose tabs name the `object-table` widgets `accounts` and `statements`
- **WHEN** the page renders
- **THEN** the first tab shows the accounts table, and opening the second shows the statements table
- **AND** no tab reads "No widget found"

#### Scenario: A count on the tab

- **GIVEN** the tab declares `countFrom: "widget"` and its table has `content.source` `{ register, schema, filter }`
- **WHEN** the list holds 4 rows
- **THEN** the tab shows the count 4

### Requirement: The widget catalog is registered when a dashboard page loads

`CnDashboardPage` SHALL import the built-in dashboard widget catalog so every
registered kind resolves on its first render. The catalog modules SHALL be
declared as side effects of the package so a consumer's production build keeps
the import. A consuming app SHALL NOT need to call
`registerBuiltinDashboardWidgets()` for a built-in kind to render.

#### Scenario: Stat tile on a fresh load

- **GIVEN** a consumer build that imports `CnDashboardPage` and never imports `CnDetailPage`, and a layout item of `type: stat`
- **WHEN** the dashboard renders as the first page of the session
- **THEN** `CnStatWidget` renders and no `unavailableLabel` wrapper appears

#### Scenario: Survives a production build

- **GIVEN** the built fixture of a consumer app with tree-shaking on
- **WHEN** its dashboard chunk is inspected
- **THEN** the catalog registration module is present

@e2e include Load the app's dashboard as the first navigation in a fresh browser context; assert every `stat` tile shows a value and no tile reads "Widget not available".

### Requirement: Registration runs once

`registerBuiltinDashboardWidgets()` and the catalog import SHALL register each
kind at most once. A second call SHALL change nothing and SHALL log nothing.

#### Scenario: App still calls the helper

- **GIVEN** an app whose `main.js` calls `registerBuiltinDashboardWidgets()` and a dashboard page that imported the catalog
- **WHEN** both have run
- **THEN** the registry holds one entry per kind and no warning was logged

@e2e exclude registry bookkeeping, unit-tested via jest, no browser surface beyond the scenario above.

### Requirement: A record list and a card grid can read an endpoint

A record list with `content.endpointSource` (with a `url`) SHALL read its rows from that endpoint through the shared
endpoint engine and SHALL NOT request OpenRegister. The rows SHALL be the payload at `responsePath`; a payload that is not
an array SHALL be an empty list; a failed read SHALL show the error text. The templates, pill, row route and header
count SHALL apply as for OpenRegister rows. A card grid with an `endpointSource` and no `objects` SHALL draw a card per
object in the payload at `responsePath`; given `objects` SHALL win and no request SHALL be made.

#### Scenario: Bank accounts with balances

- **GIVEN** a record list with `endpointSource` `{ "url": "/apps/shillinq/api/v1/cash-position", "responsePath": "accounts" }` and `title` `{name}`
- **WHEN** the endpoint returns two accounts
- **THEN** the list shows both accounts by name, and the header count reads 2

#### Scenario: A card grid fed by the endpoint

- **GIVEN** a card grid with the same `endpointSource` and no `objects`
- **WHEN** the endpoint returns two accounts
- **THEN** the grid draws two cards

### Requirement: A greeting band carries figures

The header widget SHALL draw each entry of `content.figures` as a stat tile at the right of the band, its value above its caption, and SHALL draw nothing there without the key.

#### Scenario: Four figures beside the greeting
- **GIVEN** a header widget with `greeting: true` and four figures, each a stat widget content with a source and a caption
- **WHEN** the dashboard renders it
- **THEN** the greeting SHALL sit at the left and four tiles at the right of the same band, each showing its count above its caption

#### Scenario: A malformed entry is skipped
- **GIVEN** `figures` holding an object, `null` and a string
- **WHEN** the widget renders
- **THEN** it SHALL draw one tile

#### Scenario: No figures, no change
- **GIVEN** a header widget without `figures`
- **WHEN** it renders
- **THEN** its layout SHALL be as before

@e2e exclude Asserted in tests/components/CnHeaderWidgetFigures.spec.js; the look is measured with compdiff on the KvK start page board.

### Requirement: The KPI row starts at its remembered height

Outside edit mode, CnDashboardPage SHALL remember the height its KPI row settled at (in the browser, per user, app, page and viewport width in 100 px steps). On the next visit it SHALL start the KPI row at that height as its minimum, and SHALL hold it until every KPI cell has drawn its widget, or 4 s after mount at the latest. Once released, the row SHALL take its own height, and that height SHALL be remembered. Storage that is blocked or full SHALL leave the row as it was without this.

#### Scenario: pipelinq My work, a returning reader

- **GIVEN** the reader opened My work before and its KPI row (a lazily loaded workspace filter) settled at 128 px
- **WHEN** the reader opens My work again
- **THEN** the KPI row is 128 px tall before its widget has loaded
- **AND** the grid under it does not move down when the widget draws

### Requirement: chart widget detection

CnDashboardPage SHALL resolve a widget as a chart widget when the
widget definition has `type: 'chart'` AND no `#widget-{id}` scoped slot
is provided for that widget id. Detection runs after tile detection and
custom-slot detection, before NC Dashboard API detection.

#### Scenario: chart widget detected

- GIVEN a layout item with `widgetId: 'sla-trend'` and the matching
  widget definition has `type: 'chart'` AND `props: { chartKind:
  'line', series: [{ name: 'SLA %', data: [80, 85, 90] }],
  categories: ['Jan', 'Feb', 'Mar'] }`
- AND no `#widget-sla-trend` scoped slot is provided
- WHEN the grid renders that item
- THEN `CnChartWidget` is rendered inside a `CnWidgetWrapper`
- AND CnChartWidget receives `type: 'line'` (mapped from `chartKind`),
  the same `series`, and the same `categories`

#### Scenario: tile widget still wins

- GIVEN a widget definition with `type: 'tile'` (not 'chart')
- WHEN the grid renders the item
- THEN `CnTileWidget` is rendered (tile branch wins over chart branch)

#### Scenario: custom slot beats chart branch

- GIVEN a widget definition with `type: 'chart'` AND
  `#widget-{widgetId}` scoped slot is provided
- WHEN the grid renders the item
- THEN the scoped slot content is rendered (custom slot wins)
- AND CnChartWidget is NOT mounted

#### Scenario: NC Dashboard API still triggers when type is not chart

- GIVEN a widget definition with `type: 'calendar'` and
  `itemApiVersions: [1, 2]`
- WHEN the grid renders the item
- THEN `CnWidgetRenderer` is rendered (chart branch is skipped because
  `type !== 'chart'`)

---

### Requirement: chart widget prop forwarding

CnDashboardPage SHALL forward chart-relevant entries from
`widgetDef.props` to the mounted `CnChartWidget`, translating
`chartKind` into apexcharts' `type` to avoid colliding with
`widgetDef.type`'s dispatcher meaning.

#### Scenario: chartKind translates to type

- GIVEN `widgetDef.props.chartKind` is `'donut'`
- WHEN CnChartWidget is mounted
- THEN it receives `type: 'donut'` (NOT `chartKind: 'donut'`)

#### Scenario: series and categories pass through

- GIVEN `widgetDef.props.series` is `[{ name: 'A', data: [1, 2] }]` and
  `widgetDef.props.categories` is `['x', 'y']`
- WHEN CnChartWidget is mounted
- THEN it receives the same `series` array and `categories` array

#### Scenario: pie/donut labels pass through

- GIVEN `widgetDef.props.labels` is `['Active', 'Closed']` and
  `widgetDef.props.chartKind` is `'donut'`
- WHEN CnChartWidget is mounted
- THEN it receives `labels: ['Active', 'Closed']` and `type: 'donut'`

#### Scenario: options deep-merge preserved

- GIVEN `widgetDef.props.options` is `{ stroke: { width: 3 } }`
- WHEN CnChartWidget is mounted
- THEN it receives `options: { stroke: { width: 3 } }` (CnChartWidget
  itself deep-merges with its built-in defaults)

#### Scenario: dataSource is round-tripped but not read

- GIVEN `widgetDef.props.dataSource` is `{ url: '/api/charts/sla' }`
- WHEN CnChartWidget is mounted
- THEN no fetch is initiated by the dispatcher
- AND `widgetDef.props.series` (if provided) is the source of truth for
  the chart contents

---

### Requirement: declarative chart manifest contract

CnDashboardPage SHALL accept a manifest dashboard whose `widgets[]`
includes one or more `type: 'chart'` entries with no consumer-side slot
overrides.

#### Scenario: declarative-only dashboard renders

- GIVEN `pages[]` contains `{ type: 'dashboard', config: { widgets:
  [{ id: 'w1', type: 'chart', title: 'app.t.trend', props: { chartKind:
  'line', series: [{ data: [1, 2, 3] }] } }], layout: [{ id: 1,
  widgetId: 'w1', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 4 }] }
  }`
- AND no `#widget-w1` slot is provided
- WHEN the page renders
- THEN one chart widget appears in the grid
- AND CnChartWidget is mounted with `type: 'line'` and the supplied
  series

---

### Requirement: chartKind closed-enum delegated to CnChartWidget

CnDashboardPage SHALL pass `chartKind` through to CnChartWidget without
its own validation. CnChartWidget already validates its `type` prop
against the closed enum `['area', 'line', 'bar', 'pie', 'donut',
'radialBar']`; the dispatcher does not duplicate that check.

#### Scenario: invalid chartKind triggers CnChartWidget validator

- GIVEN `widgetDef.props.chartKind` is `'sankey'` (not in the apex enum)
- WHEN CnChartWidget is mounted
- THEN Vue logs the prop validator warning from CnChartWidget
- AND the dispatcher itself emits no error

### Requirement: A page filter can read its options

A page filter with `optionsFrom` and no `options` SHALL read its options from `{ register, schema, filter? }` (OpenRegister objects) or `{ url, params?, responsePath? }` (an app endpoint), taking each option's value from `valueField` (default the id) and label from `labelField` (default `title`, else `name`), dropping rows without a value. With `clearable: true` the select SHALL offer a clear that writes `null` to the workspace key, SHALL show `placeholder` while empty, and SHALL seed nothing on mount; otherwise the first option read SHALL seed the key when it has no value.

#### Scenario: Filter by case type

- **GIVEN** a dashboard page filter `caseType` with `optionsFrom: { register: "dossiq", schema: "caseType" }`, `clearable: true` and `placeholder: "All case types"`
- **WHEN** the page loads and the reader picks Bezwaar, then clears the select
- **THEN** the options are the case types, the workspace `caseType` becomes Bezwaar's id, then null

### Requirement: The board dashboard header

In the board look CnDashboardPage SHALL render its title as an `h1` of
28px/700 with line height 1.2 and its description as 15px text in
`--color-text-maxcontrast` on its own line under the title, 6px below it.
The header actions SHALL render in this order, left to right: the view
switch, the edit-layout toggle (secondary, outlined), the Actions menu
(labelled), the buildiq square, and the manifest's header actions with the
primary rightmost. The buttons SHALL be 40px high with a 10px gap. Without
the board look the header SHALL render as before (h2 of 20px, actions in
today's order).

#### Scenario: The primary ends the row

- **GIVEN** a board dashboard with a primary header action "New publication" and edit enabled
- **WHEN** the header renders
- **THEN** the buttons read Edit layout, Actions, buildiq, New publication, left to right

#### Scenario: The greeting goes in the subtitle

- **GIVEN** a board dashboard titled "Dashboard" with description "Good morning, Pieter · Wednesday 7 October 2026"
- **WHEN** it renders
- **THEN** the h1 reads "Dashboard" at 28px and the greeting sits under it at 15px

### Requirement: The period as a segmented group

CnDashboardPage SHALL accept `dateRange.control: "segmented"`. It SHALL
render the presets as one CnSegmentedControl of `size="compact"` with an
accessible name ("Period"), each preset a segment with `aria-pressed`, in a
row of its own between the header and the KPI row. Picking a segment SHALL
run the same range change as a pill does (persistence, `date-range-change`,
`cnDashboardDateRange`). A custom range, when offered, SHALL be the last
segment and SHALL open the from/to popover. The `"pills"` and default
controls SHALL keep working unchanged.

#### Scenario: Picking a quarter

- **GIVEN** a dashboard with `dateRange.control: "segmented"` and presets last-30 and quarter
- **WHEN** the user presses Quarter
- **THEN** Quarter has `aria-pressed="true"`, the others false, and `date-range-change` fires once with the quarter range

### Requirement: A compact segmented control

CnSegmentedControl SHALL take `size` (`"normal"` default, or `"compact"`).
Compact SHALL draw a track with 3px padding, a 2px gap, radius 8px and
`--color-background-dark` ground, and segments 34px high with 0 12px
padding, radius 6px and 14px/600 text; the pressed segment SHALL take
`--color-main-background` with a 1px 2px shadow. An icon-only segment SHALL
be 40px wide. Normal SHALL render as before.

#### Scenario: Compact height

- **GIVEN** a compact segmented control with four text segments
- **WHEN** it renders in a browser
- **THEN** the track is 40px high and each segment 34px

### Requirement: The board KPI tile

In the board look CnStatWidget in the stacked layout and CnStatsBlock with
`layout="stacked"` (both draw `cn-kpi-card--stacked`) SHALL draw a 14px label
in `--color-text-maxcontrast`, the value at 28px/700 with line height 1.1 in
the main text colour, and a note at 13px/400, with a 6px gap and the card's
padding at 18px 20px. The tile SHALL show its icon (18px, before the label)
only when the tile has a link, and no icon circle. A caption variant
(`captionVariant` or `captionVariantWhen`) SHALL colour the note only for
the warning, error or danger tone. Without the board look
the stacked layout SHALL keep today's 34px value.

#### Scenario: A link tile shows its icon

- **GIVEN** two board KPI tiles with an icon, one with `content.link` and one without
- **WHEN** they render
- **THEN** only the linked tile shows the icon, before its label

#### Scenario: Success is not coloured

- **GIVEN** a board KPI tile whose `captionVariantWhen` yields the success variant
- **WHEN** it renders
- **THEN** the note is grey

### Requirement: A KPI row above the grid

CnDashboardPage SHALL read `config.kpiRow` (a list of widget ids, default
empty). The named widgets SHALL render above the grid, in the listed order,
inside a CnKpiGrid with `columns="auto"`, and SHALL NOT be placed in the
GridStack grid. CnKpiGrid SHALL accept `columns: "auto"` and SHALL then lay
its tiles out as `repeat(auto-fit, minmax(200px, 1fr))` with a 16px gap. An
id in `kpiRow` that names no widget SHALL be skipped with a development
warning. Without `kpiRow` the page SHALL render as before.
Outside edit mode, a tile whose endpoint `visibleWhen` was read and did not
hold (a role audience that refuses the reader) SHALL leave the row, as a grid
widget surrenders its cell; a tile still waiting for that answer, or whose read
failed, SHALL stay. A row left with no tiles SHALL NOT render.

#### Scenario: Four tiles on a wide screen, two on a narrow one

- **GIVEN** `kpiRow` with four stat widgets
- **WHEN** the page renders at 1240px content width and then at 700px
- **THEN** the tiles sit four in a row, then two per row, each at least 200px wide

#### Scenario: A reader outside a tile's audience gets no empty tile

- **GIVEN** `kpiRow` with four stat widgets whose `visibleWhen` reads a visibility endpoint
- **AND** the endpoint answers false for all four for this reader
- **WHEN** the page renders
- **THEN** no KPI tile is drawn and the row does not render
- **AND** when the endpoint cannot be read, the tiles stay

#### Scenario: Edit mode leaves the row alone

- **GIVEN** a page with `kpiRow` in edit mode
- **WHEN** the user drags widgets in the grid
- **THEN** the KPI row neither moves nor appears in the emitted layout

### Requirement: A dashboard card shows the header its widget reports

When a registry widget on a dashboard page emits `header` with `{ link, note, action }`, the page SHALL draw the link,
the note and the action in that widget's card header. A `headerLink` on the placement or on the widget definition
SHALL win over the reported link. A widget that reports nothing SHALL keep the link its content asks for.

#### Scenario: A counted record list

- **GIVEN** a `record-list` widget with `headerLink.label` "Alle {total} verzoeken" and `headerNote` "{total} in totaal"
- **AND** the list's total is 7
- **WHEN** the dashboard renders
- **THEN** the card header reads "Alle 7 verzoeken" as a link and "7 in totaal" as a note

#### Scenario: A widget that reports nothing

- **WHEN** a widget emits no `header` event
- **THEN** no note is drawn and the link is the one its content asks for

### Requirement: A metric prefix and suffix are translated

When a stat, stats-block entry, delta, gauge or table cell (a column's `format`) formats its value with a
`format.prefix` or `format.suffix` that is a literal string, the library SHALL run that string through the host app's translate function (`cnTranslate`, or the
widget's `translate` prop) before it joins the value. A prefix or suffix that is a `@config.<key>` or
`@object.<field>` token SHALL be resolved as before and SHALL NOT be translated. Without a translate function the
affix SHALL render as written.

#### Scenario: A Dutch suffix

- **GIVEN** a stat with `format: { style: "decimal", decimals: 1, suffix: " days" }` and a host translate that maps
  " days" to " dagen"
- **WHEN** the value 1.5 renders in the nl locale
- **THEN** the tile reads "1,5 dagen"


#### Scenario: A Dutch suffix in a table column

- **GIVEN** a table column with `format: { style: "decimal", decimals: 0, suffix: " days" }` and a host translate that
  maps " days" to " dagen"
- **WHEN** the value 466 renders in the nl locale
- **THEN** the cell reads "466 dagen"
### Requirement: A stats-block entry formats its value

A stats-block entry SHALL accept `format`, either a style name (`number`,
`currency`, `percent`, `decimal`, `duration-hours`) or an object `{ style,
currency, currencyField, decimals, prefix, suffix }`, and SHALL show its
resolved value formatted that way. A `currency` or `currencyField` on the entry
itself SHALL fill the same keys and imply `style: "currency"`. An entry with
none of the three SHALL show the plain localized count, as before. The
single-source stats block SHALL accept the same shape as its `format` prop.
Numbers SHALL be formatted with Intl in the user's Nextcloud locale, else the
browser's.

#### Scenario: "format": "currency" is honoured

- **GIVEN** a stats-block entry with `metric: "sum"`, `format: "currency"` and an app config whose `currency` is `CHF`
- **WHEN** the entry resolves to 1250
- **THEN** it shows 1250 formatted as CHF, not the bare number

#### Scenario: An entry without a format is unchanged

- **GIVEN** a stats-block entry with `metric: "count"` and no format
- **WHEN** it resolves to 1250
- **THEN** it shows the localized count

#### Scenario: The user's locale

- **GIVEN** a user whose Nextcloud locale is `nl-NL`
- **WHEN** a currency entry resolves to 1250 USD
- **THEN** it is formatted with the `nl-NL` conventions

### Requirement: A money value is shown in the currency the entry names

The currency of a money value SHALL be taken, in order, from the detail page
object's `currencyField` (dot-path allowed), from `currency` (a code, or a
`@config.<key>` or `@object.<field>` token), from the app's reporting currency
(`currency` in the page's app config), else `EUR`. A step whose value is not a
three-letter code SHALL be skipped. The stat widget's `content.format` SHALL
follow the same order.

#### Scenario: A contract in dollars

- **GIVEN** a detail page for a sales contract whose `currency` is `USD`, an app reporting currency of `EUR`, and a stats-block entry with `currencyField: "currency"`
- **WHEN** the entry resolves to 1250
- **THEN** it shows 1250 in USD

#### Scenario: The object has no currency

- **GIVEN** the same entry on an object whose `currency` is empty and an app reporting currency of `GBP`
- **WHEN** the entry resolves
- **THEN** it shows the amount in GBP

#### Scenario: A stat widget reads the object's currency

- **GIVEN** a stat widget with `format: { style: "currency", currencyField: "currency" }` on a record whose `currency` is `USD`
- **WHEN** it renders
- **THEN** the value is shown in USD

### Requirement: A widget can fold to its header

A dashboard widget whose definition or layout entry says `collapsible: true` SHALL draw a button in its card header that
folds the card to its header and opens it again. The button MUST carry `aria-expanded` and `aria-controls` naming the
card body, and a label "Collapse {title}" or "Expand {title}". A folded card MUST NOT show its body or footer. A widget
without `collapsible` SHALL behave as before.

#### Scenario: Folding a side section
- **GIVEN** My work with the widget "Recent activity" declared `collapsible: true`
- **WHEN** the user clicks "Collapse Recent activity"
- **THEN** only the card's header shows, and the button reads "Expand Recent activity"

### Requirement: A folded widget stays folded for that user

On a dashboard page that keeps a per-user layout (`userLayout` or `layoutPanel`), folding or opening a collapsible
widget SHALL be stored with that user's layout record, and the page SHALL draw the widget folded when the record says
so. "Back to default" SHALL open every folded widget again. On a page without a per-user layout the fold SHALL last for
the visit only.

#### Scenario: Collapsed stays collapsed
- **GIVEN** the user folded "Recent activity" on My work
- **WHEN** the user reloads My work
- **THEN** "Recent activity" is still folded

#### Scenario: Back to default
- **GIVEN** the user folded "Recent activity"
- **WHEN** the user chooses Back to default
- **THEN** "Recent activity" is open again

### Requirement: A KPI row can have a fixed number of columns

A dashboard's `config.kpiColumns` SHALL set the columns of its KPI row at full width to 2, 3 or 4; without it the row
stays an auto-fit grid of 200px columns.

#### Scenario: PqLoyaliteit eight tiles

- **GIVEN** a `kpiRow` of eight tiles and `kpiColumns: 4`
- **THEN** the tiles sit in two rows of four

### Requirement: A widget card can carry a line above its title

A dashboard widget definition with `eyebrow` SHALL show that text, through the host translate, on a line above the
card's title: 13px, in the muted text colour, aligned with the title. A widget without `eyebrow` SHALL render its header
as before.

#### Scenario: The forecast card

- **GIVEN** a widget `{ "title": "Prognose 13 weken", "eyebrow": "Saldo per week" }` on a dashboard
- **WHEN** the page renders
- **THEN** "Saldo per week" stands above "Prognose 13 weken" in the card header, smaller and muted

### Requirement: A page's workspace switch holds its value before its widgets read

The dashboard page SHALL start its workspace with the value each workspace switch (`style: "toggle"`) on it writes when
it is created: its `urlKey` address value when that equals its on or off value, else its scalar `default`, else its off
value. A switch gated by `visibleWhen` SHALL seed only when its content sets `seedDefault: true`.

#### Scenario: pipelinq My Work with "Show completed"
- **GIVEN** a page with a switch writing `@workspace.showDone` (no default, off value `false`) and lists plus their `visibleWhen` conditions reading `done=@workspace.showDone`
- **WHEN** the page loads without `done` in the address
- **THEN** the workspace SHALL hold `showDone: false` before any widget mounts
- **AND** each list's URL SHALL be read once, with `done=false`
- @e2e exclude {request order; covered by tests/utils/workspaceDefaults.spec.js and the perf measurement in the PR}
<!-- synced from screens-dashboard-i18n (archived 2026-12-05) -->

### Requirement: Date-range preset labels are translated

CnDashboardPage and CnDateRangePicker SHALL draw every preset label through
the host translate function, and, when the app has no translation, through
the library's own translation for the default labels ("Last 8 hours", "Last
24 hours", "Today", "Last 7 days", "Last 30 days", "Last 90 days", "Custom
range"). Any other label SHALL be drawn as written.

#### Scenario: A Dutch reader

- **GIVEN** a dashboard with the default presets and a Dutch user
- **WHEN** the period pills render
- **THEN** the pill reads "Laatste 30 dagen", not "Last 30 days"

### Requirement: Chart view labels and series names are translated

CnChartWidget SHALL draw a view's `label` and pass each series `name` to
the chart through the host translate function. A view's `series` filter SHALL
match the names as written.

#### Scenario: A view over a named series

- **GIVEN** series "Revenue" and "Margin", a view "By month" showing "Revenue", and a host translation to Dutch
- **WHEN** the view is active
- **THEN** the pill reads "Per maand" and the chart plots one series named "Omzet"

### Requirement: REQ-DP-AUD-001 The requires-app placeholder fits its tile

The placeholder for a widget whose app is missing SHALL be two lines of text and the
install button, centred so its top stays in view, and SHALL scroll rather than clip
when the tile is smaller still.

#### Scenario: Shillinq is not installed

- **GIVEN** a two-row widget that requires shillinq, which is not installed
- **WHEN** the dashboard renders
- **THEN** the text and the "Install shillinq" button SHALL be fully visible

### Requirement: CnStatsBlockWidget icon class forwarding

CnStatsBlockWidget SHALL accept an optional `iconClass: String` prop that, when set, is applied as a CSS class on the widget's outermost wrapping element. CnDashboardPage's stats-block dispatcher SHALL forward `widgetDef.props.iconClass` through to the widget via the `getStatsBlockProps` allowlist.

The intent is to let manifest authors put a Nextcloud core icon class (e.g. `icon-link`, `icon-mail`) on a KPI tile without requiring a heavyweight MDI dynamic-import path. The CSS class is rendered on a single wrapping `<div>` that has no layout styles of its own — the rendered CnStatsBlock primitive remains visually identical when `iconClass` is unset.

#### Scenario: iconClass renders as a CSS class on the wrapper

- GIVEN `<CnStatsBlockWidget :data-source="ds" iconClass="icon-link" />`
- WHEN the component renders
- THEN the outermost element is a `<div>` whose `class` attribute contains BOTH `cn-stats-block-widget` AND `icon-link`
- AND the inner `<CnStatsBlock>` renders with the same props as it would without `iconClass`

#### Scenario: iconClass defaults to empty string

- GIVEN a CnStatsBlockWidget mounted WITHOUT `iconClass`
- WHEN it renders
- THEN the outermost `<div>` carries only the `cn-stats-block-widget` class
- AND no other DOM change is visible compared to the legacy (pre-change) rendering

#### Scenario: Manifest props.iconClass reaches the widget

- GIVEN a dashboard widget definition `{ id: 'tile-1', type: 'stats-block', title: 'Sources', props: { iconClass: 'icon-link', countLabel: 'sources' }, dataSource: { register: 'oc', schema: 'sources', aggregate: 'count' } }`
- WHEN CnDashboardPage mounts the corresponding layout item
- THEN `getStatsBlockProps(item)` returns an object containing `iconClass: 'icon-link'`
- AND CnStatsBlockWidget receives `iconClass="icon-link"`
- AND the rendered KPI tile carries the `icon-link` CSS class on its wrapping `<div>`

#### Scenario: Existing widgetDef without iconClass is unchanged

- GIVEN a widgetDef with `type: 'stats-block'` and no `props.iconClass` key
- WHEN CnDashboardPage mounts it
- THEN `getStatsBlockProps(item)` returns an object that does NOT contain an `iconClass` key (the allowlist only forwards declared keys)
- AND CnStatsBlockWidget renders with its default `iconClass=''`
- AND the rendered tile is identical to the pre-change rendering apart from the wrapping `<div>` carrying `cn-stats-block-widget`

## Current Implementation Status

**Fully implemented** in `src/components/CnDashboardPage/CnDashboardPage.vue` (390 lines).

**Page header rendering (implemented):**
- Header with title (`<h2>`) and description (`<p>`) rendered conditionally
- Edit toggle button using NcButton with Pencil/Check icons
- `#header-actions` slot for custom header buttons
- Empty state using NcEmptyContent with ViewDashboardOutline icon and `#empty` slot override
- Loading state using NcLoadingIcon

**Widget type resolution (implemented, priority order):**
1. **Tile widgets** — Checked first via `isTile(item)` (widget def has `type: 'tile'`), rendered as CnTileWidget
2. **Custom slot widgets** — `hasWidgetSlot(widgetId)` checks `$scopedSlots['widget-' + widgetId]`, wrapped in CnWidgetWrapper
3. **NC Dashboard API widgets** — `isNcWidget(item)` checks for `itemApiVersions`, rendered via CnWidgetRenderer inside CnWidgetWrapper
4. **Unknown fallback** — CnWidgetWrapper with unavailableLabel text

**Edit mode (implemented):**
- `toggleEdit()` flips `isEditing` data, emits `@edit-toggle(isEditing)`
- `allowEdit` prop controls visibility of the edit button
- `isEditing` passed to CnDashboardGrid's `editable` prop

**Layout change propagation (implemented):**
- `onLayoutChange(updated)` forwards to `$emit('layout-change', updated)`

**Props (all have defaults):**
| Prop | Type | Default |
|------|------|---------|
| `title` | String | `''` |
| `description` | String | `''` |
| `widgets` | Array | `[]` |
| `layout` | Array | `[]` |
| `loading` | Boolean | `false` |
| `allowEdit` | Boolean | `false` |
| `columns` | Number | `12` |
| `cellHeight` | Number | `80` |
| `gridMargin` | Number | `12` |
| `editLabel` | String | `'Edit'` |
| `doneLabel` | String | `'Done'` |
| `emptyLabel` | String | `'No widgets configured'` |
| `unavailableLabel` | String | `'Widget not available'` |

**Emits:** `layout-change`, `edit-toggle`

**Sub-components used:** NcButton, NcEmptyContent, NcLoadingIcon, CnDashboardGrid, CnWidgetWrapper, CnWidgetRenderer, CnTileWidget

**Composable:** `useDashboardView` in `src/composables/useDashboardView.js` — manages widget definitions (app + NC), layout state, add/remove, and persistence via async callbacks.

**Consumer apps:** OpenRegister uses CnDashboardPage with 8 custom widgets (KPIs, tables, charts) in `src/views/dashboard/DashboardIndex.vue`.

## Standards & References

- **Vue 2 Options API** — Standard component structure
- **Nextcloud Vue** — Uses NcButton, NcEmptyContent, NcLoadingIcon, NcDashboardWidget from `@nextcloud/vue`
- **GridStack** — Grid layout engine via `gridstack` npm package
- **MDI icons** — Pencil, Check, ViewDashboardOutline from `vue-material-design-icons`
- **CSS** — `cn-dashboard-page` / `cn-dashboard-grid` / `cn-widget-wrapper` prefixes, Nextcloud CSS variables, scoped styles
- **Translation** — All user-visible text configurable via props with English defaults; apps pass pre-translated strings
- **OCS API** — NC Dashboard widget discovery at `/apps/dashboard/api/v1/widgets`, items at `/apps/dashboard/api/v{1,2}/widget-items`

### Requirement: The board KPI tile is stacked by default

In the board look CnStatWidget SHALL take the stacked layout when
`content.layout` is absent, and SHALL keep an explicit `layout`. A linked
board tile SHALL render no underline in any layout. Without the board look
a tile without `content.layout` SHALL keep the horizontal card.

#### Scenario: A tile without a layout is stacked in the board look

- **GIVEN** the board look and a stat tile with a caption and no `layout`
- **WHEN** it renders
- **THEN** it carries the stacked class and the caption is a line of its own under the value

#### Scenario: Without the board look nothing changes

- **GIVEN** no board look and the same tile
- **WHEN** it renders
- **THEN** it is the horizontal card with its icon circle

### Requirement: The board KPI tile can carry its icon at the end

In the board look, a tile with an icon and `content.iconPlacement: "end"`
SHALL draw the label left and the icon (18px) in a 32px circle at the right
end of the label row, and SHALL NOT draw the glyph before the label. The
circle SHALL be tinted by the tile's state: the success, warning or error
tone when the value is coloured by that variant (static `variant`,
`variantWhen` or an override), else the primary light tone. The value SHALL
keep its state colour, the success tone included. Without the board look
`iconPlacement` SHALL have no effect.

#### Scenario: The overdue tile

- **GIVEN** the board look and a tile with `iconPlacement: "end"` and `variant: "error"`
- **WHEN** it renders
- **THEN** the label is first in the label row, the circle last with the error tone, and the value is in the error colour

#### Scenario: A plain tile

- **GIVEN** the board look and a tile with `iconPlacement: "end"` and no variant
- **WHEN** it renders
- **THEN** the circle has the primary tone and no glyph precedes the label

### Requirement: The header subtitle can greet the reader

With `greeting` set to `true`, `"first"` or `"full"`, CnDashboardPage SHALL
render the header subtitle as the greeting for the time of day (with the
reader's first name, or full display name for `"full"`), today's date
written out in the user's locale, and the translated description when set,
joined by " · ". Without `greeting` the subtitle SHALL be the description
alone.

#### Scenario: An afternoon greeting

- **GIVEN** `greeting: true`, a reader named "Pieter Jansen", 14:30 and the description "website and portal"
- **WHEN** the page renders
- **THEN** the subtitle reads "Good afternoon, Pieter · <weekday day month year> · website and portal"

### Requirement: A switch row carries the view switch and link pills

In the board look CnDashboardPage SHALL render the page view switch on a row
under the header, left, instead of among the header actions. `viewLinks`
entries with a label and a `route` or `href` SHALL render on that row, right,
as pills of 34px with a 17px radius, 13px/600 text and an optional 14px icon,
labels through the host translate function. Without the board look the
view switch SHALL stay among the header actions.

#### Scenario: DqMijnWerk

- **GIVEN** the board look, two views and three `viewLinks`
- **WHEN** the page renders
- **THEN** a row under the header holds the view switch first and the three pills last, and the header actions hold no view switch

### Requirement: The header can drop the page Actions menu

With `showActionsMenu: false` CnDashboardPage SHALL NOT render the page
Actions menu in the header. By default it SHALL render it as before.

#### Scenario: A board page with buildiq and the primary only

- **GIVEN** `showActionsMenu: false`
- **WHEN** the page renders
- **THEN** the header has no Actions menu

### Requirement: A page's workspace filters hold their values before its widgets read

The dashboard page SHALL start its workspace with the value each workspace filter on it will hold: a plain-choice
filter's scalar `default`, or its `urlKey` address value when that names one of its configured options, for every
control of a bar. A filter gated by `visibleWhen` SHALL seed only when its content sets `seedDefault: true`. A filter
that finds its value already in the workspace SHALL NOT write it again.

#### Scenario: a list reads a filter's default on its first fetch
- **GIVEN** a page with a workspace filter writing `@workspace.lens` with `default: "all"`, and a list reading `@workspace.lens`
- **WHEN** the page mounts
- **THEN** the workspace SHALL hold `lens: "all"` before any widget mounts, so the list's first read carries it
- @e2e exclude {request order; covered by tests/components/CnDashboardPageWorkspaceDefaults.spec.js}

#### Scenario: a gated filter
- **GIVEN** a filter with `visibleWhen` and `default: "mine"`
- **THEN** the workspace SHALL hold no value for its key, unless its content sets `seedDefault: true`
- @e2e exclude {configuration rule; covered by tests/utils/workspaceDefaults.spec.js}

### Requirement: A widget keeps its content object between renders

A dashboard page SHALL hand a registry widget the same `content` object and the same listeners on every render while the
widget's stored content, the page's config and the reader's language are unchanged, so a page render does not re-render
a widget whose input did not change. When a value of the content changed, the widget SHALL get content with the new value.

#### Scenario: a board dashboard without widget actions re-renders

- GIVEN a board-look dashboard with `showWidgetActions: false` and a list widget without `allowCreate`
- WHEN the page renders again because its title changed
- THEN the list widget receives the same `content` object, with `allowCreate: false`
- AND the list widget does not render again

#### Scenario: the content changed in place

- GIVEN the same dashboard
- WHEN the list widget's stored `schema` is changed in place
- THEN the widget receives content with the new `schema` and `allowCreate: false`

### Requirement: A page's widget renderers load as soon as the page is known

When the route resolves to a manifest page whose `config` names widgets (`widgets`, and the `widgets` of each of its
`views`), the library SHALL start loading the registry renderer of each widget type it names, each type once, at that
moment rather than when the widget's cell first renders. A type the registry does not know, or whose renderer is not
a lazily loaded one, SHALL be skipped. Loading SHALL NOT change what the page shows.

#### Scenario: A dashboard with record lists below the first screen
- **GIVEN** a dashboard page whose `config.widgets` hold `record-list`, `saved-views` and `workspace-filter` widgets
- **WHEN** the route resolves to that page
- **THEN** the renderers of those three types start loading before the grid first renders, and each widget sends its read as soon as its cell mounts
- @e2e exclude {load timing; covered by tests/utils/preloadWidgetRenderers.spec.js}

### Requirement: A config.widgets dashboard mounts catalog widgets

CnDashboardPage SHALL mount a `config.widgets` widget whose `type` is a
dashboard catalog widget (such as `banner`, `table`, `stat`) through the
widget registry, next to tile, chart and stats-block widgets, and
`showWidgetActions: false` SHALL drop the Actions menu of every such widget
that does not set `showActions` itself.

#### Scenario: The PtDashboard shape

- **GIVEN** a dashboard with a stats-block, a banner, a table and a stat widget and `showWidgetActions: false`
- **WHEN** it renders
- **THEN** every widget mounts and no widget wrapper shows the Actions menu

### Requirement: A board dashboard without widget actions drops the Add footer

In the board look, when `showWidgetActions` is `false`, CnDashboardPage SHALL
pass `allowCreate: false` to a registry widget whose content has no
`allowCreate` key, and SHALL pass the widget's own `allowCreate` when it has
one. Without the board look, or with `showWidgetActions` on, the content
SHALL pass unchanged.

#### Scenario: A list card on PtDashboard

- **GIVEN** the board look, `showWidgetActions: false` and a table widget without `allowCreate`
- **WHEN** it renders
- **THEN** the widget receives `allowCreate: false` and draws no Add footer

#### Scenario: Without the board look

- **GIVEN** no board look and the same page
- **WHEN** it renders
- **THEN** the widget receives its content unchanged
