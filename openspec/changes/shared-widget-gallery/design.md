# Design: shared-widget-gallery

## Context

Facts as of 7 Dec 2026 (development heads: nextcloud-vue c2fddd9d, launchpad d81e09d, portaliq 0196714):

- Launchpad's gallery is `src/modals/WidgetPickerModal.vue`. It runs in `CnDialog` at the browse width (1120 px) and emits `add`, `addApp`, `addCatalogueApp`, `addCustom`, `tileForm`, `tileSave`, `addApps`, `importBookmarks`, `spot`, `dragCard`, `dragEnd`, `chooseSpot` and `trayOpen`. Its cards come from `utils/widgetPickerCards.js` (`KINDS`, `SECTIONS`, `pickerCards`, `filterCards`, `countByKind`). Placement choices come from `utils/addAtChoices.js`. The miniature is `components/WidgetMiniature.vue`, and the drop outline is `components/Workspace/DropOutline.vue`, orchestrated by `views/Views.vue` (`onPickerDragCard`, `onDropOutlineDrop`).
- The registry entry (`src/components/CnWidgetGrid/dashboardWidgetRegistry.js`) carries `renderer`, `form`, `defaultContent`, `displayName`, `icon`, `noChrome`, `minWidth`, `minHeight`, `surfaces`, `public`, `placeholder`, `translatable` and `requires`. It has no kind, description, search words, default size or sample content. Launchpad keeps those in its own `constants/widgetRegistry.js`.
- `CnAddWidgetModal` configures one `{type, content}` and makes no API call. With `preselectedType` or `editingWidget` it shows no type select.
- `CnBuildiqEditButton` imports `@nextcloud/vue` and drives `useManifestEditor`. The public entry `@conduction/nextcloud-vue/public` is checked by `npm run check:public-safe` to import nothing from `@nextcloud/*`.

## Goals

- One gallery component both apps mount, with launchpad's behaviour as the reference.
- The host owns its catalogue, its placement and its storage. The picker owns the browsing, the choosing and the drag.
- Portaliq can show the buildiq square on a public page without loading `@nextcloud/vue`.

## Non-goals

- A grid of its own. Drops land on the host's `CnDashboardGrid`.
- Persistence, edit mode, locks or drafts. Those stay with each host.

## Decisions

### D1. The host supplies cards, the picker does not read stores

`CnWidgetPicker` takes `catalogue`: an array of cards. A card is `{key, type, title, line, kind, section?, icon, miniature?, size, synonyms?, unavailable?, badge?, testid?}`.

- `type` is the registry key the host places. `key` is unique per card, so two cards may place the same type with different content (launchpad's app tiles).
- `size` is `{w, h}` in grid cells.
- `unavailable` is `{reason}`. The card is drawn grey with the reason and cannot be chosen, dragged or placed.

The kinds and sections come from props too, each with its label, so launchpad keeps "Widgets from Launchpad" and portaliq gets "Inhoud", "Navigatie" and the rest.

Why: launchpad's catalogue mixes registry types, Nextcloud dashboard widgets, app tiles and the app catalogue. Portaliq's mixes registry types and its `nl*` widgets. Neither fits a registry-only list. A card list fits both.

### D2. `widgetCatalogue()` builds cards from the registry

For a host whose catalogue is the registry, `widgetCatalogue({surface, host, include?})` returns cards from the registry entries listed for `surface`. With `host: 'public'`, every entry whose `public` is not `true` gets `unavailable: {reason}` with the library's text "Not available on a public page" (nl "Niet beschikbaar op een openbare pagina") and sorts after the available cards. Portaliq uses it. Launchpad keeps its own card builder and passes the result in.

### D3. The picker emits intent, the host places

- `add` `{card, spot}`: Add widget, a double click, a drop or an Add at… choice. `spot` is `{x, y, w, h, makeRoom}`, or `null` for the host's default spot.
- `drag-start` `{card, size}` and `drag-end`.
- `close`.

The Add at… menu needs the free cells. The picker computes them from `placements` and `columns` (props), with launchpad's `addAtChoices` moved into `src/utils/widgetPlacement.js`. `defaultSpot` (`'first-free'`, the default, or `'bottom'`) sets which choice comes first and where Add widget places. Launchpad keeps `'first-free'`. Portaliq passes `'bottom'`, because portaliq's REQ-SNW-002 explains why its authors need a predictable place.

### D4. The tray and the outline are separate components

During a drag `CnWidgetPicker` hides its dialog and renders the tray (teleported to `body`, no backdrop). `CnWidgetDropOutline` is a sibling the host mounts beside its grid. It takes `active`, `title`, `size`, `columns`, `placements`, `gridElement`, `keyboard` and `start`, and emits `drop` and `cancel`. Hosts wire the picker's `drag-start` to the outline, as launchpad's `Views.vue` does today. The outline reads the cell size from the grid element, so portaliq's row height works without a prop.

Why two components: the outline sits over the host's grid, inside the host's layout. The picker cannot know where that is.

### D5. Launchpad's extras enter through slots

- `#before-search`: the assistant line (REQ-WDG-045).
- `#card-form="{card, back}"`: a form that opens inside the window instead of placing (launchpad's App or link tile, REQ-WDG-040).
- `#after-sections`: "Can't find your app?".

The picker emits `card-form` for a card that carries `opensForm: true`, and shows the slot until the host calls `back`.

### D6. The miniature uses the registry renderer and sample content

`CnWidgetMiniature` mounts `entry.renderer` with `sampleContent` inside a scaled, inert frame (`aria-hidden`, `inert`, no pointer events). The miniature passes `preview: true`, and a renderer that sees it sends no request. A type without `sampleContent`, or one that throws, shows its icon. A card may also bring its own `miniature` slot content (launchpad's Nextcloud widget frame).

### D7. A public-safe buildiq square

`CnBuildiqSquare` lives in `src/public/components/`. It is a button with the bundled buildiq glyph in the board orange (`board-buildiq-orange`), and a WAI-ARIA menu of host-supplied `actions` (`{key, label, disabled?, href?}`). It emits `action` with the key. Its strings are props, like the other public blocks. It imports nothing from `@nextcloud/*`, so `check:public-safe` keeps passing. It renders nothing when `available` is false.

`CnBuildiqEditButton` stays as it is. Portaliq's site uses the square, its admin app keeps the full button.

## Risks

- **Launchpad regressions.** The picker carries about forty launchpad requirements (REQ-WDG-010, 028, 040, 041, 043, 045, 048, 049, 051, 052). Mitigation: launchpad's existing picker tests move with the component and run against `CnWidgetPicker`. The launchpad change keeps its Playwright journeys unchanged as the acceptance test.
- **Bundle size.** The picker pulls `CnDialog` and `NcTextField`. Portaliq loads it only in its editor bundle, never in the visitor bundle.
- **Miniatures that fetch.** A renderer that ignores `preview` would send requests from the gallery. Mitigation: a registry-wide test mounts every miniature with the network stubbed, as launchpad's REQ-WDG-048 test does.

## Open questions for Ruben

The full list, numbered across the three changes, is in portaliq's `pages-on-shared-widget-gallery/design.md`. Two of them touch this change:

- **Q4.** Should `CnBuildiqEditButton`'s "Add widget…" in every manifest-rendered app also open `CnWidgetPicker` (and then `CnAddWidgetModal` with the chosen type), in this round or in a later change? Recommendation: later, in its own change, so this one stays the move of an existing gallery.
- **Q5.** Portaliq's palette places a widget on a click. Launchpad's gallery chooses on a click and places with Add widget. The shared picker does it launchpad's way, with portaliq's default spot "bottom". Is that right for portaliq's authors? Recommendation: yes, one behaviour in both apps.
