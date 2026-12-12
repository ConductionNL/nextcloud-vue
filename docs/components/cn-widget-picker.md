# CnWidgetPicker

The Add widget gallery of every Conduction page builder: launchpad dashboards, buildiq app pages and portaliq site
pages (nextcloud-vue change `shared-widget-gallery`, boards LpChooseWidget and LpDragWidget). A 1120 px window with the
host's kicker over "Add widget", a search field, the kinds with their counts and the cards under their section
headings; Cancel and Add widget at the foot.

The host feeds it: cards from [`widgetCatalogue`](../utilities/widget-catalogue.md) plus its own, the kinds and the
sections. It makes no request, imports no store and never changes the grid: it reports what the user does through
events, and the host places the widget.

## Import

```js
import { CnWidgetPicker, CnWidgetDropOutline, widgetCatalogue } from '@conduction/nextcloud-vue'
```

## Usage

```vue
<CnWidgetPicker
  ref="picker"
  :open="pickerOpen"
  kicker="Mijn werkplek"
  :catalogue="[...widgetCatalogue({ surface: 'app-dashboard' }), ...ownCards]"
  :kinds="[{ id: 'content', label: t('myapp', 'Content') }, { id: 'data', label: t('myapp', 'Data') }]"
  :placements="layout"
  :columns="12"
  @add="({ card, spot }) => place(card, spot)"
  @drag-start="dragging = $event"
  @drag-end="dragging = null"
  @close="pickerOpen = false" />

<CnWidgetDropOutline
  :active="dragging !== null"
  :title="dragging?.card.title"
  :size="dragging?.size"
  :placements="layout"
  :grid-element="() => $refs.grid.$el"
  :keyboard="dragging?.keyboard"
  :start="dragging?.start"
  @drop="spot => { place(dragging.card, spot); $refs.picker.endDrag() }"
  @cancel="$refs.picker.endDrag()" />
```

A card:

```js
{ type: 'calendar', title: 'Calendar', line: 'Your appointments', kind: 'data', icon: 'Calendar', synonyms: ['agenda'],
  size: { w: 4, h: 3 }, miniature: 'calendar', section: 'nextcloud', badges: ['New'],
  unavailable: { reason: 'Not allowed for your role' }, opensForm: false }
```

`badges` draws one pill per entry and wins over the single `badge`, which still works when a card has no `badges`.

## Placing

Every host places the same way (REQ-SWG-004):

- a click selects a card (`aria-pressed="true"`, a check);
- Add widget, or a double click, emits `add` with `{card, spot}` at the first free spot, and the picker stays open;
- Enter opens the Add at… menu: first free spot, top (`makeRoom: 'all'`), bottom after the last widget, and choose
  column and row, which emits `drag-start` with `keyboard: true` and a `start` spot;
- a drag emits `drag-start` with `{card, size}` and the window collapses to a tray at the bottom with no backdrop, so the
  grid takes the drop through `CnWidgetDropOutline`. The window comes back on a drop, on Escape, or when the host calls
  `endDrag()`.

A card with `unavailable` is shown grey with its reason and is never chosen, dragged or placed. A card with
`opensForm` emits `card-form` and shows the host's `#card-form` slot in the place of the cards until `back()`.

## Slots

| Slot | Scope | What |
|---|---|---|
| `before-search` | | Above the search, such as an assistant line |
| `after-sections` | | Below the last section, such as a request for a missing app |
| `card-form` | `{ card, back }` | A form shown for a card with `opensForm` |
| `card-form-actions` | `{ card, back }` | The footer while a card form shows. The picker's own Cancel and Add widget step aside then, as the form carries its own buttons; empty without this slot |
| `miniature` | `{ card }` | A card's miniature in place of its registry renderer |

## Events

| Event | Payload |
|---|---|
| `add` | `{ card, spot: {x, y, w, h, makeRoom} }` |
| `drag-start` | `{ card, size, keyboard, start }` |
| `drag-end` | |
| `card-form` | `{ card }` |
| `search` | the search text |
| `close` | |

## Props

| Prop | Type | Default | Description |
|---|---|---|---|
| `open` | Boolean | `false` | Whether the picker is open; opening clears the search and the choice |
| `kicker` | String | `''` | The line above the title |
| `title` | String | `''` | The title; "Add widget" when empty |
| `catalogue` | Array | `[]` | The cards |
| `kinds` | Array | `null` | `[{ id, label }]` after All; unset, each card's kind |
| `sections` | Array | `null` | `[{ id, label, hint }]`; a card files under its `section` |
| `placements` | Array | `[]` | The host's placements, for the first free spot and Add at… |
| `columns` | Number | `12` | The grid's column count |
| `titleOf` | Function | title, customTitle or type | The name of a placed widget, for "Bottom, after \<widget>" |
| `initialKind` | String | `'all'` | The kind chosen when the picker opens |
| `resume` | Boolean | `false` | Open where the person left off: keep the search text, kind and chosen card of the last time and focus that card (or the search field). For a host returning from a set-up form's Cancel (launchpad#3500) |
