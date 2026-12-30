# Proposal: shared-widget-gallery

## Why

Ruben decided on 7 Dec 2026 that portaliq builds its pages on launchpad's grid and widget modal, not on its own concept. The grid is shared already: launchpad and portaliq both draw `CnDashboardGrid` over the shared `dashboardWidgetRegistry`. The gallery is not. Launchpad's Add widget window (`launchpad/src/modals/WidgetPickerModal.vue`, 1754 lines) is bound to launchpad's stores. Portaliq has its own non-modal `WidgetPalettePanel`, which it built because its first modal had a backdrop that blocked every drop.

Launchpad solved that drop problem since (REQ-WDG-051, board LpDragWidget). During a drag the window steps aside into a slim tray, and a dashed outline marks the cells the widget would take. That is the behaviour Ruben wants in both apps. So the gallery moves into this library, host-neutral, and both apps use it.

Portaliq also needs the buildiq entry point on its public site. Ruben's rule of 18 Oct 2026: arranging a page lives under the buildiq button, and apps get no layout button of their own. `CnBuildiqEditButton` drives a manifest editor and imports `@nextcloud/vue`. A portal page has neither, so the library adds a public-safe buildiq square whose menu the host supplies.

## What changes

- **`CnWidgetPicker`** (new, `src/dialogs/`): the Add widget gallery, generalised from launchpad's `WidgetPickerModal`. The host supplies the catalogue as cards. The picker offers kinds with counts, search, a click selects, Add widget or a double click places at the first free spot, a drag onto a `CnDashboardGrid` places at the drop, the Add at… keyboard menu, and shows greyed the cards the host says are not available here (a role, or a public surface). It makes no API call and imports no store.
- **`CnWidgetDropOutline`** (new): the dashed outline over a `CnDashboardGrid` while a card is dragged or placed by keyboard, generalised from launchpad's `DropOutline`.
- **`CnWidgetMiniature`** (new): a card's miniature, drawn by the type's own renderer with its sample content, generalised from launchpad's `WidgetMiniature`.
- **Registry gallery fields**: a registry entry may carry `kind`, `description`, `synonyms`, `defaultSize` and `sampleContent`. A helper, `widgetCatalogue()`, builds picker cards from the registry for a surface and a host, and marks the cards the host may not mount.
- **`CnBuildiqSquare`** in `@conduction/nextcloud-vue/public`: the orange buildiq square with a menu of host-supplied actions, free of `@nextcloud/*` imports.
- Launchpad-only parts stay in launchpad and enter through slots: the assistant line, the tile form inside the window and "Can't find your app?".

## Consumers affected

- **launchpad**: replaces `WidgetPickerModal` with `CnWidgetPicker` (launchpad change `adopt-shared-widget-gallery`). All its current behaviour stays.
- **portaliq**: replaces `WidgetPalettePanel` and the side inspector with `CnWidgetPicker` and `CnAddWidgetModal`, and its pencil control with `CnBuildiqSquare` (portaliq changes `pages-on-shared-widget-gallery` and `mijn-pages-on-grid`).
- Other apps: none. `CnBuildiqEditButton` and its "Add widget…" item are unchanged.

## Backward compatibility

Additive. Every new prop has a default, and no existing export changes. A registry entry without the new gallery fields keeps working: its card falls back to `displayName`, `icon` and a 4 by 3 size.

## Out of scope

- Moving `CnBuildiqEditButton`'s "Add widget…" onto `CnWidgetPicker` for manifest-rendered apps. Ruben decided on 7 Dec 2026 that this is a later change of its own (Q4).
- Launchpad's edit mode, presence, lock and draft, and its storage. They stay in launchpad.
- The board. The spec follows the Fable board once it is drawn.
