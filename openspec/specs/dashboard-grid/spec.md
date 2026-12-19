---
status: reviewed
---

# CnDashboardGrid Specification

## Purpose

`CnDashboardGrid` is the core grid layout engine that wraps GridStack.js. It manages grid initialization, item positioning, drag/drop, resize, and layout synchronization. It is a low-level component used internally by `CnDashboardPage`.

---

## Requirements

### Requirement: GridStack integration and initialization

CnDashboardGrid SHALL initialize a GridStack.js instance on mount, binding it to the `.grid-stack` container element, with the configured columns, cell height, margin, and float mode.

#### Scenario: grid initializes on mount

- GIVEN the component receives a `layout` array with 3 items
- WHEN the component mounts
- THEN `GridStack.init()` is called on the `.grid-stack` element with `column`, `cellHeight`, `margin`, `float: true`, `animate: true`, and `removable: false`
- AND all 3 items are rendered at their specified grid positions using `gs-*` attributes

#### Scenario: GridStack 12, 13 and 14 read the same layout mode

- GIVEN the consumer installs GridStack 12, 13 or 14 (the peer range)
- WHEN the grid initializes
- THEN it passes both `float` (read by 12 and 13) and `mode` (`'float'` or `'top'`, read by 14), naming the same layout
- AND an item dragged or resized lands where it is put, and a 12-column layout stacks in one column on a phone

#### Scenario: grid is destroyed on component teardown

- GIVEN the grid has been initialized
- WHEN the component is destroyed (`beforeDestroy`)
- THEN `grid.destroy(false)` is called to clean up the GridStack instance without removing DOM elements

---

### Requirement: 12-column grid system

CnDashboardGrid SHALL use a 12-column grid by default, configurable via the `columns` prop.

#### Scenario: default 12-column layout

- GIVEN `columns` is not specified (default `12`)
- WHEN a layout item has `gridWidth: 6`
- THEN the item occupies exactly half the grid width

#### Scenario: custom column count

- GIVEN `columns` is set to `6`
- WHEN a layout item has `gridWidth: 3`
- THEN the item occupies half the grid width

#### Scenario: full-width item

- GIVEN `columns` is `12`
- WHEN a layout item has `gridWidth: 12`
- THEN the item spans the entire grid width

---

### Requirement: configurable cell height

CnDashboardGrid SHALL support a configurable cell height in pixels via the `cellHeight` prop, defaulting to `80`.

#### Scenario: default cell height

- GIVEN `cellHeight` is not specified (default `80`)
- WHEN a layout item has `gridHeight: 2`
- THEN the item renders at approximately 160px tall (plus margin)

#### Scenario: custom cell height

- GIVEN `cellHeight` is `120`
- WHEN a layout item has `gridHeight: 3`
- THEN the item renders at approximately 360px tall (plus margin)

---

### Requirement: drag-and-drop repositioning

CnDashboardGrid SHALL allow drag-and-drop repositioning of widgets when `editable` is `true`, and prevent it when `editable` is `false`.

#### Scenario: drag enabled in edit mode

- GIVEN `editable` is `true`
- WHEN the user drags a widget from `gridX: 0, gridY: 0` to `gridX: 4, gridY: 2`
- THEN the widget moves to the new grid position
- AND `@layout-change` is emitted with the updated position

#### Scenario: drag disabled in view mode

- GIVEN `editable` is `false`
- WHEN the user attempts to drag a widget
- THEN the widget does not move
- AND no `@layout-change` event is emitted

#### Scenario: edit mode toggled dynamically

- GIVEN the grid is initialized with `editable: false`
- WHEN `editable` changes to `true`
- THEN `grid.enable()` is called and drag/resize become active
- AND when `editable` changes back to `false`, `grid.disable()` is called

---

### Requirement: resize with handles

CnDashboardGrid SHALL allow widget resizing via GridStack resize handles when `editable` is `true`.

#### Scenario: resize a widget

- GIVEN `editable` is `true` and a widget has `gridWidth: 6, gridHeight: 2`
- WHEN the user drags the resize handle to expand the widget
- THEN the widget dimensions update to the new size
- AND `@layout-change` is emitted with the updated `gridWidth` and `gridHeight`

#### Scenario: resize disabled in view mode

- GIVEN `editable` is `false`
- WHEN the user attempts to resize a widget via its handle
- THEN the widget dimensions do not change

---

### Requirement: collision avoidance with float mode

CnDashboardGrid SHALL use GridStack float mode (`float: true`) to allow free-form placement of widgets without automatic packing, while still preventing widget overlap through GridStack's built-in collision detection.

#### Scenario: widgets do not overlap

- GIVEN two widgets exist on the grid
- WHEN the user drags one widget onto the position of another
- THEN GridStack prevents the overlap by repositioning or blocking the move

#### Scenario: free-form placement with gaps

- GIVEN `float: true` is configured
- WHEN the user places a widget at `gridY: 4` with nothing above it
- THEN the widget remains at `gridY: 4` and is not auto-packed to `gridY: 0`

---

### Requirement: layout serialization format

CnDashboardGrid SHALL use layout items with `gridX`, `gridY`, `gridWidth`, and `gridHeight` properties, mapping them to GridStack's `gs-x`, `gs-y`, `gs-w`, and `gs-h` attributes respectively.

#### Scenario: layout item maps to GridStack attributes

- GIVEN a layout item `{ id: 1, widgetId: 'kpis', gridX: 2, gridY: 0, gridWidth: 8, gridHeight: 3 }`
- WHEN the grid renders the item
- THEN the DOM element has attributes `gs-id="1"`, `gs-x="2"`, `gs-y="0"`, `gs-w="8"`, `gs-h="3"`

#### Scenario: GridStack positions map back to layout format

- GIVEN GridStack reports a changed item with `{ id: '1', x: 4, y: 2, w: 6, h: 4 }`
- WHEN `handleGridChange` processes the change
- THEN the emitted layout item has `{ gridX: 4, gridY: 2, gridWidth: 6, gridHeight: 4 }`
- AND all other properties of the original layout item are preserved via spread

---

### Requirement: minimum widget sizes

CnDashboardGrid SHALL enforce minimum widget dimensions via `minWidth` and `minHeight` props, defaulting to `2` grid units each.

#### Scenario: resize respects minimum width

- GIVEN `minWidth` is `2`
- WHEN the user attempts to resize a widget narrower than 2 columns
- THEN the widget width stays at 2 columns minimum

#### Scenario: resize respects minimum height

- GIVEN `minHeight` is `2`
- WHEN the user attempts to resize a widget shorter than 2 rows
- THEN the widget height stays at 2 rows minimum

#### Scenario: minimum dimensions applied via gs-min attributes

- GIVEN `minWidth` is `3` and `minHeight` is `2`
- WHEN a layout item is rendered
- THEN the DOM element has `gs-min-w="3"` and `gs-min-h="2"`

---

### Requirement: edit mode enable and disable

CnDashboardGrid SHALL control the editability of the grid via the `editable` prop, initializing GridStack with `disableDrag` and `disableResize` set to the inverse of `editable`.

#### Scenario: grid initializes as non-editable by default

- GIVEN `editable` is not specified (default `false`)
- WHEN GridStack initializes
- THEN `disableDrag: true` and `disableResize: true` are passed to `GridStack.init()`

#### Scenario: grid initializes as editable

- GIVEN `editable` is `true`
- WHEN GridStack initializes
- THEN `disableDrag: false` and `disableResize: false` are passed to `GridStack.init()`

---

### Requirement: animation on layout changes

CnDashboardGrid SHALL enable GridStack animations so that widgets animate smoothly when repositioned or resized.

#### Scenario: animation is enabled

- GIVEN the grid initializes
- WHEN `GridStack.init()` is called
- THEN the `animate: true` option is passed to the configuration

#### Scenario: widget moves with animation

- GIVEN `animate: true` is configured and `editable` is `true`
- WHEN the user drags a widget to a new position
- THEN the widget slides smoothly to its new grid cell rather than snapping instantly

---

### Requirement: layout change emission

CnDashboardGrid SHALL emit `@layout-change` with the complete updated layout array after any drag or resize operation.

#### Scenario: drag emits updated positions

- GIVEN a layout with items A and B, where A is at `gridX: 0, gridY: 0`
- WHEN the user drags item A to `gridX: 4, gridY: 2`
- THEN `@layout-change` is emitted with the full layout array containing A's new position and B unchanged

#### Scenario: resize emits updated dimensions

- GIVEN a widget with `gridWidth: 6, gridHeight: 2`
- WHEN the user resizes it to `gridWidth: 8, gridHeight: 4`
- THEN `@layout-change` is emitted with the full layout array containing the widget's new dimensions

#### Scenario: empty change is ignored

- GIVEN the GridStack `change` event fires with an empty items array
- WHEN `handleGridChange` is called with `items` being `null` or length `0`
- THEN no `@layout-change` event is emitted

---

### Requirement: layout synchronization from prop changes

CnDashboardGrid SHALL synchronize the grid when the `layout` prop changes externally, adding new items and removing stale items.

#### Scenario: adding a widget updates the grid

- GIVEN the grid has 2 items
- WHEN the `layout` prop changes to include a 3rd item
- THEN on `$nextTick`, the new DOM element is found by `[gs-id]` and `grid.makeWidget(el)` is called

#### Scenario: removing a widget updates the grid

- GIVEN the grid has 3 items
- WHEN the `layout` prop changes to 2 items (one removed)
- THEN `grid.removeWidget(el, false)` is called for the removed item's element (keeping DOM intact for Vue)

#### Scenario: updating existing item positions

- GIVEN the grid has 2 items
- WHEN the `layout` prop changes with an existing item at a new position
- THEN the deep watcher triggers `syncGridItems` which reconciles the grid state

### Requirement: A card moved up by the layout stops under the cards above it

When a layout change moves a card the grid already tracks UP (for example the page re-compacting its display layout
after a conditional widget left), CnDashboardGrid SHALL move the cards in row order and SHALL NOT place a card above
the first row under the cards before it in the same columns, as the grid holds them (a size-to-content cell counts
with the height its content gave it). A card moved down, or moved up with nothing in the way, SHALL go where the
layout puts it. These moves SHALL NOT emit `layout-change`.

#### Scenario: the counters stay under a grown greeting

- GIVEN a size-to-content greeting authored 1 row tall that its content grew to 2 rows, and counters on row 3
- WHEN the layout moves the counters to row 1 (a banner between them left)
- THEN the counters move to row 2 and the greeting stays on row 0

#### Scenario: a card moved down keeps the row the layout gives

- GIVEN a card on row 3
- WHEN the layout moves it to row 6
- THEN the card moves to row 6

---

### Requirement: configurable grid margin

CnDashboardGrid SHALL support a configurable grid margin in pixels via the `margin` prop, defaulting to `12`.

#### Scenario: default margin applied

- GIVEN `margin` is not specified (default `12`)
- WHEN the grid initializes
- THEN GridStack is initialized with `margin: 12`

#### Scenario: custom margin

- GIVEN `margin` is `8`
- WHEN the grid initializes
- THEN GridStack is initialized with `margin: 8`, reducing spacing between widgets

---

### Requirement: scoped slot for widget content

CnDashboardGrid SHALL provide a `#widget` scoped slot for each grid item, passing the layout item as slot props.

#### Scenario: widget slot receives item data

- GIVEN a layout item `{ id: 1, widgetId: 'kpis', gridX: 0, gridY: 0, gridWidth: 12, gridHeight: 2 }`
- WHEN the grid renders the item
- THEN the `#widget` scoped slot receives `{ item }` where `item` is that layout object

#### Scenario: empty default slot

- GIVEN no `#widget` slot content is provided by the parent
- WHEN the grid renders the item
- THEN the widget area renders empty (the parent, typically `CnDashboardPage`, is responsible for content)

---

### Requirement: accessibility for grid navigation

CnDashboardGrid SHALL rely on GridStack's built-in accessibility model for drag-and-drop interactions and use Nextcloud CSS variables for visual theming to support users with custom contrast settings.

#### Scenario: placeholder is visually distinguishable

- GIVEN `editable` is `true` and the user is dragging a widget
- WHEN the drag placeholder appears
- THEN it uses `var(--color-primary-element-light)` background and `var(--color-primary-element)` dashed border for high-contrast visibility

#### Scenario: grid works with keyboard-driven users

- GIVEN a keyboard-only user interacts with the dashboard
- WHEN `editable` is `false` (default view mode)
- THEN all widget content is focusable and navigable via standard tab order without interference from the grid layout

---

### Requirement: The cards are drawn at their places on load

CnDashboardGrid SHALL build its GridStack grid with the move animation off and SHALL turn the animation on only after the cards have been drawn at their places (two animation frames later). A card SHALL NOT be drawn at the grid's top-left corner and slide to its place on load. Moves after that (a drag, a resize, a card that grows) SHALL animate as before.

#### Scenario: dossiq Dashboard on load

- **GIVEN** a dashboard of eleven cards in a twelve-column grid
- **WHEN** the page loads
- **THEN** each card is first drawn at its own column and row
- **AND** no card slides in from the grid's top-left corner

### Requirement: A size-to-content cell starts at its remembered height

With `heightMemoryKey` set and the grid not in edit mode, CnDashboardGrid SHALL remember the height each size-to-content cell settled at (in the browser, under that key, with the row split and the viewport width in 100px steps) and SHALL start each such cell at its remembered height on the next mount, holding that height as the cell's minimum while the hold lasts. A remembered height SHALL be used only for the same row split and viewport width bucket; a grid reflowed to fewer columns than its own SHALL NOT be remembered. Storage that is blocked or full SHALL leave the grid as it was without the key. CnDashboardPage SHALL give each grid section a key of the reader's user id, the app id, the page id (or the address: path and hash) and the section, and no key while editing.

#### Scenario: a returning reader opens the dossiq Dashboard

- **GIVEN** the reader loaded the Dashboard before and its "My open work" card settled at 316 grid rows
- **WHEN** the reader opens the Dashboard again in the same browser
- **THEN** "My open work" is drawn 316 rows tall before its list has loaded
- **AND** the cards under it do not move down when the list arrives

#### Scenario: a first visit

- **GIVEN** nothing is remembered under the key
- **WHEN** the page loads
- **THEN** the size-to-content cells are sized to their content as before

### Requirement: A held height is released once the widgets have loaded

The held heights SHALL be released once no held cell's content has changed for 500ms and no loading indicator (`[aria-busy="true"]`, `.loading-icon`, `.icon-loading`, `.icon-loading-small`) shows inside a size-to-content cell, and at the latest 4s after the grid was built. On release each held cell SHALL get its own minimum back and be sized to its content, every measure before any write; a cell whose content is now shorter SHALL shrink once. A content change SHALL extend the hold while it lasts. Turning edit mode on SHALL drop the hold. The heights SHALL be remembered again a second after the last change once released.

#### Scenario: a case list that is shorter today

- **GIVEN** "Cases you follow" was remembered at 506 rows and holds two cases fewer today
- **WHEN** its list has loaded and the grid has been quiet for 500ms
- **THEN** the cell shrinks to its content once
- **AND** its new height is remembered for the next visit

### Requirement: A stat tile is as tall loading as loaded

A loading CnStatWidget SHALL show its spinner in a box of the number's line height, and SHALL hold the place of a stacked caption (when the tile has one) and of its note with an invisible line, so the tile does not grow when its number and caption arrive.

#### Scenario: dossiq's KPI row

- **GIVEN** five stacked stat tiles with captions read from one endpoint
- **WHEN** the endpoint answers
- **THEN** the tiles keep their height (within a few pixels)
- **AND** the grid under the KPI row does not move down

### Requirement: a placement can start below every earlier row

A dashboard placement with `clear: true` MUST start below the lowest card that starts on an earlier layout row, in any column, after the cards are measured to their content, and MUST stay there outside edit mode.

#### Scenario: DqMijnWerk
- GIVEN My tasks and Recent activity on the side track reaching lower than Verder werken on the main track
- THEN "Zaken die u volgt" and "Mijn archiefbeoordelingen" both start under Recent activity

#### Scenario: DqMijnTeam
- GIVEN Wachtrij van uw team taller than Vastgelopen zaken beside it
- THEN "Zaken per status" and "Zaken per type" both start under Wachtrij van uw team

### Requirement: A size-to-content cell ends at its content

In view mode, a dashboard grid with `float: false` that holds a size-to-content cell SHALL draw each layout row as eight
GridStack rows of an eighth of the cell height, with every item's row, height, minimum height and size-to-content row
maximum scaled by eight and a size-to-content cell's minimum height one such row, so a size-to-content cell ends within one such row of its content and the items below move up.
A cell that does not size to content SHALL keep its pixel place and size. The grid SHALL NOT report packing or measuring
in split rows as a layout change. Every other grid (editable, `float: true`, or without a size-to-content cell) SHALL be
built on whole layout rows as before, and entering edit mode SHALL rebuild the grid on whole rows.

#### Scenario: Mijn werk

- **GIVEN** a packing dashboard with a three-row size-to-content card holding about 110px of content over the card below it
- **WHEN** the dashboard is shown
- **THEN** the card is at most 10px taller than its content plus the grid margins
- **AND** the card below it starts directly under it
- **AND** the card beside it has the place and size it has on a grid that does not pack

### Requirement: A growing cell keeps the order of the cards under it

When a size-to-content cell grows after the grid is built, every card that the growth would overlap SHALL move down by the growth, and so SHALL every card that such a move would overlap, before the cell grows. Cards beside the cell SHALL keep their place. The order of the cards from top to bottom SHALL stay as authored, whether the grid packs (`float: false`) or not. This order SHALL hold for a cell that grows while the grid is built and for one that grows later; while the grid is built it SHALL be kept by rendering, and so adding, the items top to bottom, then left to right. A cell that shrinks SHALL behave as before.

#### Scenario: pipelinq's simple dashboard at 1100 wide

- **GIVEN** a full-width size-to-content banner over four stat tiles, a full-width card under the tiles, and two lists under that card
- **WHEN** the banner's text wraps and the banner grows from two rows to three
- **THEN** the tiles, the full-width card and the lists each move down one row
- **AND** the full-width card stays above the lists

#### Scenario: portaliq's portal page, one cell that grows alone

- **GIVEN** a grid with one full-width size-to-content cell that holds the page's tab strip
- **WHEN** the cell's content arrives after the grid is built and the cell grows
- **THEN** the cell grows in place on its own row and is never moved by its own growth
- **AND** the page raises no error and the tab strip shows

### Requirement: Cards a layout change adds keep their authored order

When the layout of a built grid changes and brings in cards the grid does not hold yet (a `layoutWhen` swap, a view switch), the grid SHALL add those cards top to bottom and then left to right, and SHALL size a size-to-content card among them only after every new card is placed. The sizing SHALL run in the same order and through the path that moves the cards under a growing cell down first. A card the grid already holds SHALL be moved to its new place as before.

#### Scenario: PqWerkplekKlant, the call starts

- **GIVEN** the werkplek dashboard, and an in-call layout with a full-width size-to-content tile row on row 0 and three columns of cards from row 2
- **WHEN** a call starts and the page swaps to the in-call layout
- **THEN** every new card is added before any of them is sized
- **AND** the tile row is added first and sized first, so it stays above the three columns

### Requirement: the cards of a row can share one height

Dashboard placements with `sameHeight: true` that start on the same layout row MUST be drawn at the height of the tallest of them (a size-to-content one stretched, a fixed-height one counted but never stretched), MUST follow that height when the content grows or shrinks, and MUST keep their own heights in edit mode and on a reflowed (stacked) grid.

#### Scenario: DqProcesanalyse KPI tiles
- GIVEN four KPI tiles on one row, one with a caption
- THEN all four are as tall as the one with the caption, their content at the top

#### Scenario: DqProcesanalyse charts
- GIVEN "Doorlooptijd per status" shorter than "Doorstroom" beside it
- THEN both cards are as tall as Doorstroom

### Requirement: A card the layout brings back stands under the cards above it

When a layout change adds a card the grid does not hold yet (for example a widget whose `visibleWhen` became true),
CnDashboardGrid SHALL add it at its authored row, or at the first row under the cards before it in the same columns
as the grid holds them when that row is lower (a size-to-content cell counts with the height its content gave it).
A card the layout moves DOWN SHALL stop under those cards in the same way; with nothing in the way it SHALL go where
the layout puts it. The cards above SHALL keep their rows. On a reflowed grid the cards SHALL be added as before.

#### Scenario: the forecast comes back under a grown quarterly overview

- GIVEN a size-to-content quarterly overview on row 5 authored 3 rows tall that its content grew to 7 rows
- WHEN the layout brings back the forecast authored on row 8 under it
- THEN the forecast is added on row 12 and the quarterly overview stays on row 5

#### Scenario: a card brought back with nothing in the way keeps its row

- GIVEN a quarterly overview on row 5 holding its authored 3 rows
- WHEN the layout brings back the forecast authored on row 8
- THEN the forecast is added on row 8

#### Scenario: a card moved down stops under a grown cell

- GIVEN a size-to-content quarterly overview on row 5 grown to 7 rows and a schedule on row 8 below it
- WHEN the layout moves the schedule to row 10
- THEN the schedule moves to row 12

#### Scenario: a card the compaction lifted makes room for the cards brought back above it

- GIVEN the forecast hidden, and the schedule authored on row 10 standing on row 12 under a quarterly overview grown to
  7 rows
- WHEN the layout brings back the forecast authored on row 8, 2 rows tall, and returns the schedule to row 10
- THEN the forecast is added on row 12 and the schedule moves to row 14, under it, before the forecast is added

### Requirement: The cards keep their row order after a change

After a layout change, after each round of cells measured to their content and after GridStack's own resize pass,
CnDashboardGrid SHALL place every card on its layout row, or under the cards of earlier layout rows in its columns
with the heights those cards have now when they reach lower, keeping each card's height and column. Moves down SHALL
be made bottom-most first, then moves up top-most first, in one batch, and SHALL NOT emit `layout-change`. A page
whose cards already stand so SHALL see no move. Edit mode, a reflowed or filling grid and a layout with `clear` rows
SHALL be left as they are.

#### Scenario: the schedule stays under the forecast on a year change

- GIVEN the supervision plan switched back to a year with a forecast, the categories card growing after the forecast
  and the schedule were placed, so GridStack pushed the schedule above the forecast
- WHEN the cells are measured
- THEN the quarterly overview and the risk rows stand under the categories, the forecast and the capacity proposal
  under them, and the schedule under those

#### Scenario: a gap a shrunk card left is closed

- GIVEN the categories card shrinking from 5 rows to 2 for a year without a plan
- WHEN the cells are measured
- THEN the cards under it move up to their layout rows, or under the cards above them

#### Scenario: a resize does not lift cards into the room of hidden cards

- GIVEN a packing board whose case lists on row 13 are hidden, with the calendar authored on row 20 below them
- WHEN the grid's container gets narrower as the page's scrollbar appears, and GridStack resizes the grid
- THEN the calendar stays on its layout row; it does not rise into the room of the hidden lists and drop back later

### Requirement: The grid re-measures once after the app navigation opens or closes

While the app navigation's own width transition runs (a `transitionrun` of `margin`, `transform`, `width`,
`flex-basis` or `inset` on `.app-navigation` or `#app-navigation-vue`), CnDashboardGrid SHALL NOT run GridStack's
resize pass nor size the cells the content observer reports. When the last such transition ends or is cancelled, or
at the latest 600 ms after it started, it SHALL run GridStack's resize pass once (keeping the row order as above),
which sizes every size-to-content cell at the new width; when the width did not change after all, it SHALL instead size
every cell reported meanwhile once. A transition of an element inside the navigation SHALL NOT hold the grid.

#### Scenario: closing the navigation re-measures the Dashboard once

- GIVEN a Dashboard with size-to-content cards and the app navigation open
- WHEN the user closes the navigation and the grid gets wider on every frame of its transition
- THEN no card is measured during the transition, and when it ends GridStack resizes the grid once, sizing each card
  once

### Requirement: A stretched fitted card keeps its content at the top

A card in a `sameHeight` row that the row makes taller than its content SHALL
keep its content at the top, also when the dashboard page fits it to its
content (a stat tile).

#### Scenario: Four stat tiles, one with a caption

- **GIVEN** four stacked stat tiles in a `sameHeight` row, one with a caption
- **WHEN** the row renders
- **THEN** every tile's label sits on the same top inset

## Current Implementation Status

**Fully implemented** in `src/components/CnDashboardGrid/CnDashboardGrid.vue` (225 lines).

**Grid initialization (implemented):**
- Uses `GridStack.init()` on mount with configurable `column`, `cellHeight`, `margin`, `float: true`, `animate: true`
- Imports `gridstack` and its CSS (`gridstack/dist/gridstack.min.css`)
- Renders layout items via `v-for` with GridStack `gs-*` attributes (`gs-id`, `gs-x`, `gs-y`, `gs-w`, `gs-h`, `gs-min-w`, `gs-min-h`)

**Drag and resize (implemented):**
- `editable` prop controls `disableDrag` and `disableResize` on init
- Watcher on `editable` calls `this.grid.enable()` / `this.grid.disable()` dynamically
- `minWidth` and `minHeight` props set minimum dimensions via `gs-min-w` and `gs-min-h` attributes

**Layout change emission (implemented):**
- GridStack `change` event handler (`handleGridChange`) maps grid positions back to the layout array format
- Emits `@layout-change` with updated positions (`gridX`, `gridY`, `gridWidth`, `gridHeight`)

**Layout synchronization (implemented):**
- Deep watcher on `layout` prop calls `syncGridItems(newLayout)`
- Adds new items by finding unmatched DOM elements and calling `grid.makeWidget(el)` via `$nextTick`
- Removes stale items by finding grid nodes not in the new layout and calling `grid.removeWidget(el, false)`

**Scoped slot (implemented):**
- `#widget` scoped slot passes `{ item }` for each layout item
- Default slot content is empty (parent provides rendering)

**Props:**
| Prop | Type | Default | Implemented |
|------|------|---------|-------------|
| `layout` | Array | required | Yes |
| `editable` | Boolean | `false` | Yes |
| `columns` | Number | `12` | Yes |
| `cellHeight` | Number | `80` | Yes |
| `margin` | Number | `12` | Yes |
| `minWidth` | Number | `2` | Yes |
| `minHeight` | Number | `2` | Yes |

**Emits:** `layout-change`

**CSS:** Uses `cn-dashboard-grid` prefix, Nextcloud CSS variables (`var(--color-main-background)`, `var(--color-primary-element-light)`, `var(--color-primary-element)`), scoped styles with `:deep()` for GridStack overrides.

**Not yet implemented:** All spec requirements are implemented.

## Standards & References

- **GridStack.js** — Third-party grid layout library; imported as `gridstack` npm package
- **Vue 2 Options API** — Component uses `export default { name, props, data, watch, mounted, beforeDestroy, methods }`
- **Nextcloud CSS variables** — Used for background, placeholder borders, and border-radius
- **WCAG AA** — Drag-and-drop interaction inherits GridStack's accessibility model; no additional ARIA roles added by this component
