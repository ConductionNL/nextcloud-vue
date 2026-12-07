# CnWidgetPickerModal

The one add-widget window of every Conduction widget builder: launchpad dashboards, buildiq app pages and portaliq
site pages open it the same way (hydra change `shared-page-editor-kit`, board LpChooseWidget). A 1120 px window with
the page's name over "Add widget", a search field, the kinds with their counts and the cards of the chosen kind in
two columns; Cancel and Add widget at the foot.

The cards come from the widget catalog: every [`dashboardWidgetRegistry`](../utilities/dashboard-widget-registry.md)
type with a form that the `surface` allows (see [`listWidgetCatalog`](../utilities/list-widget-catalog.md)), plus the
`items` the app hands in. The window only emits `select`; where the widget goes is the editor's job.

## Import

```js
import { CnWidgetPickerModal } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnWidgetPickerModal
  :open="pickerOpen"
  :page-name="dashboard.name"
  :items="ncDashboardItems"
  :kinds="[
    { id: 'widgets', label: t('myapp', 'Widgets') },
    { id: 'apps', label: t('myapp', 'Other apps') },
    { id: 'admin', label: t('myapp', 'Admin widgets'), disabled: true, disabledReason: t('myapp', 'Your role cannot add these.') },
  ]"
  @select="addWidget"
  @close="pickerOpen = false" />
```

A catalog item:

```js
{ type: 'nl-hero', name: 'Hero', description: 'A large heading with a picture.', icon: 'ImageArea', category: 'site', defaultSize: { w: 12, h: 4 } }
```

An item may carry `disabled: true` and a `disabledReason`; a kind may too. Greyed cards and kinds stay visible with
their reason, and cannot be placed.

A card is chosen with a click (or Space) and placed with Add widget; a double click or Enter places it at once.

With `panel` the window becomes a region beside the page (portaliq's site palette), so cards can be dragged onto a
grid that stays reachable; add `placeOnClick` when a click should place at once.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `open` | `boolean` | `false` | Whether the window is open. Opening clears the search and the choice. |
| `pageName` | `string` | `''` | The page the widget goes on, shown above the title. |
| `title` | `string` | `'Add widget'` | The window title. |
| `items` | `Array` | `[]` | The app's own catalog items, after the registry's. An item with the same `type` and `category` as a registry type replaces it. |
| `includeRegistry` | `boolean` | `true` | Include the registry types for `surface`. |
| `surface` | `string` | `'app-dashboard'` | The page's surface, as registry `surfaces` names it. |
| `userAddableOnly` | `boolean` | `false` | List only registry types with `userAddable: true`. |
| `kinds` | `Array` | `null` | The kinds `[{ id, label, disabled?, disabledReason? }]`, in order. Unset: each item's `category`, in catalog order. |
| `sections` | `Array` | `null` | Headings inside the list, `[{ id, label, hint? }]`; a card files under its `section`. Unnamed sections go last. |
| `detail` | `boolean` | `false` | Show the `detail` slot instead of the cards, without the footer (a tile form opened from a card). |
| `draggable` | `boolean` | `false` | Cards can be dragged onto the page; the host handles `dragstart`. |
| `placeOnEnter` | `boolean` | `true` | Enter places the card. Off: Enter emits `enter` so the host can offer spots first. |
| `initialKind` | `string` | `'all'` | The kind chosen on open. |
| `panel` | `boolean` | `false` | A labelled region beside the page instead of a modal window: no backdrop, no focus trap, so the page stays a drop target. Escape and Close emit `close`. |
| `placeOnClick` | `boolean` | `false` | A click places the card at once, as a palette does. |

A catalog item may also carry `keywords` (extra words the search matches, such as an NL Design System name), `section`, `testid` (the card's `data-testid`), `iconUrl`, `iconClass` or `badge` (a short pill on the card, such as "Older widget type").

## Slots

| Slot | Props | Description |
|------|-------|-------------|
| `before` | none | Above the search, such as an assistant line that proposes a widget. |
| `over-cards` | none | Over the cards, such as a menu of spots opened with Enter. |
| `after-cards` | none | Under the cards, such as "Can't find your app?". |
| `detail` | none | Replaces the cards while `detail` is set. |
| `card-preview` | `{ item }` | Above the card's name, such as a miniature of the widget. |
| `card-icon` | `{ item }` | Replaces the card's icon. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `select` | catalog item with `defaultSize` filled in | The user placed a card. |
| `close` | none | Cancel, Escape or the close button. |
| `enter` | catalog item | Enter on a card while `placeOnEnter` is off. |
| `dragstart` | catalog item, DragEvent | A card is dragged out of the window (`draggable`). |
| `dragend` | catalog item | The drag ended. |
| `search` | string | The search text changed, such as for a request form that starts from it. |
