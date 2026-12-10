import Playground from '@site/src/components/Playground'
import GeneratedRef from './_generated/CnActionsBar.md'

# CnActionsBar

Toolbar that combines an item count display, a primary Add button, a view-mode toggle (Cards / Table), and an overflow actions menu containing Refresh, Import, Export, Copy-selected, and Delete-selected. All built-in mass actions are individually toggle-able.

**Wraps**: NcButton, NcActions

## Try it

<Playground component="CnActionsBar" />

## Usage

```vue
<CnActionsBar
  :pagination="pagination"
  :object-count="items.length"
  :selected-ids="selectedIds"
  add-label="Add Client"
  add-icon="AccountGroup"
  @add="createNew"
  @refresh="reload"
  @show-import="openImport"
  @show-export="openExport"
  @show-copy="openMassCopy"
  @show-delete="openMassDelete"
  @view-mode-change="viewMode = $event" />
```

Custom action items can be injected into the overflow menu:

```vue
<CnActionsBar ...>
  <template #action-items>
    <NcActionButton @click="openReport">
      <template #icon><ChartBar :size="20" /></template>
      Export report
    </NcActionButton>
  </template>
</CnActionsBar>
```

### Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `pagination` | Object | `null` | Pagination state `{ total, page, pages, limit }` — used to render "Showing X of Y" |
| `objectCount` | Number | `0` | Number of currently visible items |
| `selectable` | Boolean | `true` | Whether rows/cards can be selected |
| `selectedIds` | Array | `[]` | Currently selected item IDs — controls disabled state of mass actions |
| `allMatchingTotal` | Number | `0` | How many rows match the list, when the strip may offer **Select all N matching** (`CnIndexPage` sets it once the whole page is ticked and more rows match). `0` offers nothing |
| `allMatchingSelected` | Boolean | `false` | The selection is widened to every matching row; the strip reads "All N matching selected" and offers the way back |
| `addLabel` | String | `'Add'` | Label for the primary Add button |
| `addIcon` | String | `''` | MDI icon name for the Add button (falls back to Plus) |
| `showAdd` | Boolean | `true` | Whether to show the Add button |
| `addDisabled` | Boolean | `false` | Whether the Add button is disabled |
| `addHref` | String | `null` | URL the Add button links to. The button becomes a real link (middle-click, open in new tab) and still emits `add` on a plain click; a ctrl/cmd/shift click opens a new tab and emits nothing. Wins over `addTo`. |
| `addTo` | String\|Object | `null` | vue-router location (path or `{ name, params }`) the Add button links to. The href is resolved through the router; a plain click routes in place and still emits `add`, so the host must not navigate on `add` itself; a ctrl/cmd/shift click opens a new tab and emits nothing. Ignored when the router cannot resolve it. CnIndexPage sets it for a named source's `addRoute`. |
| `headerActions` | Array | `[]` | Page-level actions in the overflow menu: `{ id, label, icon?, disabled?, href?, to?, linkTarget? }`. Clicking emits `header-action`. An entry with `href` (a finished URL) or `to` (vue-router location) renders as a real link (`NcActionLink`, `linkTarget` as its `target`) that still emits `header-action` on a plain click, so the host must not navigate for it again; a ctrl/cmd/shift click opens a new tab and emits nothing. CnIndexPage resolves a manifest entry's `href` (an instance path through `generateUrl()`) and `target` into `href` / `linkTarget` before handing it over, and emits nothing upward for it. |
| `viewMode` | String | `'table'` | Current view mode: `'table'`, `'cards'`, or `'map'` |
| `showViewToggle` | Boolean | `true` | Whether to show the Cards/Table toggle (each option carries a leading icon) |
| `cardsLabel` | String | `''` | Label for the cards/grid view-toggle option (defaults to "Cards") |
| `tableLabel` | String | `''` | Label for the table/list view-toggle option (defaults to "Table") |
| `cardsIcon` | String | `''` | MDI icon name for the cards option (defaults to the built-in grid icon); resolved via CnIcon |
| `tableIcon` | String | `''` | MDI icon name for the table option (defaults to the built-in list icon); resolved via CnIcon |
| `showMap` | Boolean | `false` | Whether to render the third "Map" toggle segment. Off by default, so existing two-segment consumers are unchanged |
| `mapLabel` | String | `''` | Label for the map view-toggle option (defaults to "Map"). Only shown when `showMap` |
| `mapIcon` | String | `''` | MDI icon name for the map option (defaults to the built-in map-marker icon); resolved via CnIcon |
| `showSearch` | Boolean | `false` | Show an inline search field on the left of the bar; emits `search` on input. The field takes the place of the "Showing X of Y" counter unless `showCountWithSearch` is set |
| `searchPlacement` | String | `''` | Board look only: `'toolbar'` draws the search field on row 1, before Filter and the view switch, instead of at the start of row 2 |
| `searchValue` | String | `''` | Current value of the inline search field (controlled) |
| `searchPlaceholder` | String | `''` | Placeholder / accessible label for the inline search field |
| `showCountWithSearch` | Boolean | `false` | Keep the "Showing X of Y" counter visible beside the inline search field: after the search and any `#after-search` controls, before the view toggle, on one line, moving to the next row on a narrow bar when there is no room. It is an `aria-live="polite"` region there, so a changed total is announced. Like the counter without search, it only shows text while `pagination.total` is above 0; at 0 the region stays mounted but empty and visually hidden, so results coming back after none are announced too. No effect without `showSearch` |
| `refreshing` | Boolean | `false` | Whether a refresh is currently in progress |
| `refreshDisabled` | Boolean | `false` | Whether the Refresh action is disabled |
| `showMassImport` | Boolean | `true` | Whether to show the Import action |
| `showMassExport` | Boolean | `true` | Whether to show the Export action |
| `showMassCopy` | Boolean | `true` | Whether to show the Copy selected action |
| `showMassDelete` | Boolean | `true` | Whether to show the Delete selected action |
| `inlineActionCount` | Number | `2` | How many actions to show inline (rest go in overflow) |
| `showRequestFeature` | Boolean | `false` | Show a built-in "Request a feature" entry in the overflow (after Refresh + headerActions). Emits `@request-feature`; the host opens the CnSuggestFeatureModal |

### Events

| Event | Payload | Description |
|-------|---------|-------------|
| `add` | — | Add button clicked |
| `refresh` | — | Refresh action triggered |
| `request-feature` | — | Built-in "Request a feature" overflow item clicked (only when `showRequestFeature`) |
| `view-mode-change` | `'table'` \| `'cards'` | View toggle changed |
| `show-import` | — | Import action triggered |
| `show-export` | — | Export action triggered |
| `show-copy` | — | Copy selected action triggered |
| `show-delete` | — | Delete selected action triggered |
| `clear-selection` | — | Selection strip's Clear control clicked; the host should empty its selection (`CnIndexPage` does this and re-emits `select` with `[]`) |
| `select-all-matching` | — | **Select all N matching** clicked; the host widens its selection to the list's query |
| `select-page-only` | — | The way back clicked; the host narrows the selection to the ticked page |

### Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `after-search` | — | Refinement controls beside the search field on the bar's LEFT side (e.g. an `NcActions` filter menu with a funnel icon) — the left side groups the visual controls (search, filters, view toggle) |
| `filters` | — | Inline filter controls rendered inside the bar, between the view toggle and the add/actions (e.g. a `CnQuickFilterBar` segmented toggle). |
| `actions` | — | Custom buttons rendered between the sidebar toggle and the primary Add button. |
| `actions-end` | — | Custom buttons rendered AFTER the primary Add button, immediately before the overflow menu (e.g. `CnIndexPage`'s saved-views control) — for content that belongs grouped with "browse/manage" controls rather than with the app-specific buttons in `#actions`. |
| `header-actions` | — | Extra buttons placed after the Add button, before the overflow menu |
| `action-items` | — | Extra `NcActionButton` items injected into the overflow menu |
| `mass-actions` | `{ count, selectedIds }` | Extra mass-action items at the bottom of the overflow menu (optional mirror of the strip's actions) |
| `selection-actions` | `{ count, selectedIds }` | The host's bulk-action buttons (NcButton family) in the contextual selection strip shown while `selectable` and a selection is active — the primary bulk-actions surface, with a live `role="status"` count and a built-in Clear control |

> **Upgrading:** `#actions` used to render *after* the Add button. It now renders *before* it, and the old position is the new `#actions-end`. Content passed to `#actions` therefore moves to the other side of Add — move it to `#actions-end` to keep the previous placement.

## Documentation link

Set `documentationUrl` to add a **Documentation** entry to the overflow menu (just before Request a feature). It renders as a link that opens the URL in a new tab (`target="_blank"`, `rel="noopener noreferrer"`); customise the wording with `documentationLabel`. Empty (the default) hides it. This mirrors the widget Actions menu's Documentation entry. [`CnIndexPage`](./cn-index-page.md) forwards its own `documentationUrl` / `documentationLabel` props here.

## Reference (auto-generated)

The tables below are generated from the SFC source via `vue-docgen-cli`. They reflect what's actually in [`CnActionsBar.vue`](https://github.com/ConductionNL/nextcloud-vue/blob/beta/src/components/CnActionsBar/CnActionsBar.vue) and update automatically whenever the component changes.

<GeneratedRef />

### Additional props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `showSidebarToggle` | Boolean | `false` | Whether to show the Search/Columns sidebar toggle button (lets the index sidebar default to closed and open on demand). |
| `sidebarOpen` | Boolean | `false` | Current open state of the sidebar (controls the toggle button's pressed state). |
| `availableViewModes` | Array | `['cards','table']` | Which view-mode segments to show, in order (add `list`). |
| `customViewSegments` | Array | `[]` | Segments of the page's own views (CnIndexPage `customViews`): `[{ mode, label, icon }]`. A mode listed in `availableViewModes` draws with this label and icon (a CnIcon name; empty draws a grid). |
| `listLabel` | String | `''` | Label for the list view-toggle option. |
| `listIcon` | String | `''` | MDI icon for the list view-toggle option. |
| `showSortSelect` | Boolean | `false` | Show a standalone sort dropdown (card/list views). |
| `sortOptions` | Array | `[]` | Options `{ value, label }` for the sort dropdown. |
| `sortValue` | String | `''` | Selected sort option value (controlled). |
| `sortLabel` | String | *(i18n)* | Accessible label for the sort dropdown. |

## `showCount` and `showActionsMenu`

`showCount` (default `true`): `false` drops the "Showing 20 of 258" line. `showActionsMenu` (default `true`): `false` drops the overflow Actions menu (Refresh, Import, Export, mass actions, header actions), for a page that offers its actions as buttons elsewhere (CnIndexPage `headerButtons`).

## On a phone

At 640px window width or less the bar keeps Add, search and the view switch, and folds the rest into the one Actions menu: the inline action count drops to 0, and the sort select (`showSortSelect`) becomes a "Sort by" radio group in that menu, emitting `sort-change` as the select does. Both come back when the window widens. Without an Actions menu (`showActionsMenu: false`) the sort stays a select. Buttons in the `#actions` slot are the host's own markup and stay in the bar; declare an action as a header action to have it fold into the menu.

## Board layout

Under the board look (`layout="board"`, or the app's `cnLook`) the bar draws no band and lays out two rows: the quick-filter chips, the saved-view chips and the "Save view" button, a labelled Filter button carrying the number of active filters, and an icon-only view switch (table, cards, board, map) on row 1; the search field, "Active:", one removable chip per `activeFilterChips` entry and "Clear all" on row 2. New props: `layout`, `activeFilterChips` (`{ key, label }`), `activeFilterCount`, `showBuildiqButton`, `bulkNoun` and `bulkHint`. New events: `remove-filter` and `clear-filters`. While rows are selected the bulk band renders as its own region after the toolbar element, not inside it. With `bulkBandAlways` the band shows before a selection too, its buttons disabled until rows are selected (DqZaken, DqWerkbord), when it has an action to offer. `bulkLead` replaces the band's lead ("1 zaak geselecteerd") and `bulkCancel` ends it with a Cancel button that clears the selection. Without the look the bar renders as before.

`showBuildiqButton` (Boolean, default true): set false when the page draws the buildiq square in its own header.

### Disabled view segments

Under the board look `disabledViewModes` (an array of modes) draws view switch segments the page cannot open, in the fixed order table, cards, board, map, disabled and titled `<mode>: not available on this list`. A mode that is also offered renders once, enabled. `CnIndexPage` fills it from `config.viewSwitch`. `viewModeLinks` (`{ board: { href, to? } }`) draws a mode that opens another page as a link in its place in the switch: a plain click pushes `to` on the router when given, and `href` serves a new tab; a mode the page offers in place stays a button.
