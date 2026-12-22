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

For a host whose catalogue is the registry, `widgetCatalogue({surface, host, include?, alsoFrom?})` returns cards from the registry entries listed for `surface`, plus those listed for the surfaces in `alsoFrom`. With `host: 'public'`, every entry whose `public` is not `true`, and every entry from `alsoFrom` only, gets `unavailable: {reason}` with the library's text "Not on a public page" (nl "Niet op een openbare pagina") and sorts after the available cards. Unavailable cards are shown greyed, never hidden: the board `portaliq/PtSiteWidgetGallery` shows Mijn omgeving greyed on a public page. Portaliq uses it. Launchpad keeps its own card builder and passes the result in.

### D3. The picker emits intent, the host places

- `add` `{card, spot}`: Add widget, a double click, a drop or an Add at… choice. `spot` is `{x, y, w, h, makeRoom}`; for Add widget and a double click it is the first free spot.
- `drag-start` `{card, size}` and `drag-end`.
- `close`.

The first free spot and the Add at… menu need the free cells. The picker computes them from `placements` and `columns` (props), with launchpad's `addAtChoices` moved into `src/utils/widgetPlacement.js`. Placing is the same for every host, and no prop changes it (REQ-SWG-004): a click selects, Add widget or a double click places at the first free spot, a drag places at the drop. Ruben chose launchpad's behaviour for both apps on 7 Dec 2026.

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

## Decisions on the open questions (Ruben, 7 Dec 2026)

The questions are closed. The full list is in portaliq's `pages-on-shared-widget-gallery/design.md`. Two touched this change:

- **Q4, `CnBuildiqEditButton`'s "Add widget…" for every manifest-rendered app:** a later change of its own. It is out of scope here; the button and its `CnAddWidgetModal` type select stay as they are.
- **Q5, click behaviour:** launchpad's. A click selects a card; Add widget or a double click places it at the first free spot; a drag places it at the drop. REQ-SWG-004 makes this a requirement for every host, so launchpad and portaliq share it. The `defaultSpot` prop of the first draft is gone.
