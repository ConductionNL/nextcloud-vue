# widget-picker Delta: shared-widget-gallery

**Status**: draft
**Scope**: `CnWidgetPicker`, `CnWidgetDropOutline`, `CnWidgetMiniature` and `src/utils/widgetPlacement.js`. Generalised from launchpad's `WidgetPickerModal`, `DropOutline` and `WidgetMiniature` (launchpad REQ-WDG-040 to REQ-WDG-052, boards `launchpad/LpChooseWidget` and `launchpad/LpDragWidget`). Decision Ruben 7 Dec 2026.

## ADDED Requirements

### Requirement: The widget picker is host-neutral and fed by the host (REQ-SWG-001)

The library SHALL provide `CnWidgetPicker` under `src/dialogs/`. It SHALL take its cards from the `catalogue` prop, and its kinds and sections, each with a label, from the `kinds` and `sections` props. It SHALL make no HTTP request, SHALL import no store and SHALL NOT import `@nextcloud/axios` or `@nextcloud/router`. It SHALL report what the user does through events: `add` with `{card, spot}`, `drag-start` with `{card, size}`, `drag-end`, `card-form` with `{card}` and `close`. It SHALL NOT change the host's grid or placements itself.

#### Scenario: Two hosts, two catalogues
- **GIVEN** host A passes three cards of kind `content` and host B passes five cards of kind `nav`
- **WHEN** each opens the picker
- **THEN** host A's picker shows its three cards and host B's shows its five
- **AND** neither picker sent a request

#### Scenario: Placing is the host's work
- **GIVEN** the picker is open with a chosen card
- **WHEN** the user chooses Add widget
- **THEN** the picker emits `add` with that card and the first free spot
- **AND** the host's `placements` prop is unchanged until the host changes it

### Requirement: The picker draws the gallery as LpChooseWidget draws it (REQ-SWG-002)

The picker SHALL open one `CnDialog` at the browse width (1120 px) with the host's `kicker` above the title "Add widget" (nl "Widget toevoegen"). The dialog SHALL hold, in order, the `#before-search` slot, a search field, a column of kinds and, to its right, the cards grouped under their section headings. A card SHALL show its miniature (REQ-SWG-009) above its icon, its title and one line. The footer SHALL offer Cancel and Add widget. Add widget SHALL be disabled until a card is chosen.

#### Scenario: Open the picker
- **GIVEN** a host that passes the kicker "Mijn werkplek" and cards in two sections
- **WHEN** the picker opens
- **THEN** the dialog is 1120 px wide and reads "Mijn werkplek" over "Add widget"
- **AND** it shows the search, the kinds and the two sections in that order, each card with a miniature, an icon, a title and a line
- **AND** Add widget is disabled

#### Scenario: Cancel closes without adding
- **GIVEN** the picker is open with a chosen card
- **WHEN** the user chooses Cancel or presses Escape
- **THEN** the picker emits `close` and does not emit `add`

### Requirement: Kinds with counts and search narrow the cards (REQ-SWG-003)

The kind column SHALL list "All" first and then every kind the host passes, each with the number of available and unavailable cards in it. Choosing a kind SHALL show only its cards. The search field SHALL narrow the cards within the chosen kind to those whose title, line, `type` or any of its `synonyms` contains the typed text, ignoring case and diacritics. The picker SHALL announce the number of matching cards through a polite live region. When nothing matches, it SHALL say "No widgets found" and show no empty section.

#### Scenario: Filter by kind
- **GIVEN** the picker is open on All with four `data` cards among ten
- **WHEN** the user chooses the kind `data`
- **THEN** only the four `data` cards are shown and the kind reads 4

#### Scenario: A synonym finds the card
- **GIVEN** a card titled "Kop" with the synonym "titel"
- **WHEN** the user types "titel"
- **THEN** the "Kop" card is shown
- **AND** a screen reader hears "1 widget found"

#### Scenario: Nothing matches
- **GIVEN** the picker is open
- **WHEN** the user types "zzz"
- **THEN** the picker says "No widgets found" and shows no section heading

### Requirement: A click selects, Add widget places at the first free spot, a drag places at the drop (REQ-SWG-004)

Every host SHALL place cards the same way; this is launchpad's behaviour, decided for launchpad and portaliq alike (Ruben, 7 Dec 2026). A click on an available card SHALL only select it and mark it selected (`aria-pressed="true"` and a check); it SHALL NOT place it. Add widget (nl "Widget toevoegen"), or a double click on a card, SHALL place the selected card at the first free spot: the picker SHALL emit `add` with the card and the first spot, scanning rows from the top and columns from the left, where the card fits at its size without covering another widget. A drag SHALL place the card where it is dropped (REQ-SWG-006, REQ-SWG-007). The picker SHALL stay open after a click or a double click, so the user can place a second card. A host SHALL NOT change where these three gestures place a card.

#### Scenario: A click only selects
- **GIVEN** the picker is open
- **WHEN** the user clicks the Calendar card
- **THEN** the Calendar card is marked selected and Add widget is enabled
- **AND** no `add` is emitted

#### Scenario: Add widget places at the first free spot
- **GIVEN** a 12-column grid whose first free spot for 4 by 3 cells is column 7, row 3, and the Calendar card selected
- **WHEN** the user chooses Add widget
- **THEN** the picker emits `add` with the Calendar card and `{x: 6, y: 2, w: 4, h: 3, makeRoom: false}`
- **AND** the picker is still open

#### Scenario: A double click places at once
- **GIVEN** the same grid
- **WHEN** the user double-clicks the Notes card, 4 by 3
- **THEN** the picker emits `add` with the Notes card at column 7, row 3

#### Scenario: A drag places at the drop
- **GIVEN** the same grid with column 1, row 6 free for 4 by 3 cells
- **WHEN** the user drags the Calendar card there and drops it
- **THEN** the drop outline emits `drop` with `{x: 0, y: 5, w: 4, h: 3, makeRoom: false}` and the host places the card there, not at the first free spot

### Requirement: A card not available here is marked and cannot be placed (REQ-SWG-005)

A card with `unavailable: {reason}` SHALL be drawn grey with its reason under its line, SHALL carry `aria-disabled="true"` and SHALL NOT be chosen, dragged, placed or offered in the Add at… menu. A card with `badge` SHALL show that badge. The host decides the reason: launchpad passes "Not allowed for your role", and a public host passes "Not on a public page" (REQ-SWG-012). An unavailable card SHALL be shown, never hidden.

#### Scenario: A widget the role may not add
- **GIVEN** a card Embedded page with `unavailable: {reason: 'Not allowed for your role'}`
- **WHEN** the user clicks it, presses Enter on it or tries to drag it
- **THEN** it reads "Not allowed for your role", is not chosen and no `add` or `drag-start` is emitted

#### Scenario: A widget a public page cannot mount
- **GIVEN** a card Calendar marked unavailable with the reason "Niet op een openbare pagina"
- **WHEN** the picker renders in Dutch
- **THEN** the card is shown, grey, with that reason; it is not hidden

### Requirement: Dragging a card makes the window give way to the grid (REQ-SWG-006)

Every available card SHALL be draggable. When a drag starts the picker SHALL emit `drag-start` with the card and its size and SHALL collapse to a slim tray at the bottom of the viewport. The tray SHALL paint no backdrop and SHALL cover no part of the grid above it, so the grid takes the pointer. The tray SHALL show the kicker, the title "Add widget, collapsed while dragging" (nl "Widget toevoegen, ingeklapt tijdens het slepen"), one row of cards with the dragged card's place as a dashed outline, the hint "Drag a card into place. The window comes back when you drop or press Esc." (nl "Sleep een kaart naar zijn plek. Het venster komt terug als je loslaat of op Esc drukt.") and the actions Add at…, Open window and Close. When the drag ends, by a drop, by Escape or by a drop outside the grid, the picker SHALL emit `drag-end` and the window SHALL come back.

The hint names no surface: the same picker adds to a launchpad dashboard, a buildiq app page and a portaliq site page, so a word like "dashboard" would be wrong on two of the three.

The window must give way. Portaliq built a non-modal panel because its first modal's backdrop took every pointer, so no one could drop on the canvas. This requirement makes the tray's shape a requirement, not a style choice.

#### Scenario: The grid stays reachable during a drag
- **GIVEN** the picker is open over a host page with a `CnDashboardGrid`
- **WHEN** the user starts dragging the Calendar card
- **THEN** the dialog has collapsed to the tray, no backdrop is in the document
- **AND** `document.elementFromPoint` at the centre of the grid returns an element inside the grid

#### Scenario: Escape brings the window back
- **GIVEN** the user is dragging a card
- **WHEN** they press Escape
- **THEN** `drag-end` is emitted, no `add` is emitted and the window is back

### Requirement: A drop outline marks where the card lands (REQ-SWG-007)

The library SHALL provide `CnWidgetDropOutline`, which a host mounts beside its `CnDashboardGrid`. While `active` and the pointer is over the grid, it SHALL draw a dashed outline over the cells the card would take at its size, read the grid's column width and row height from `gridElement`, and show "<widget> goes here" (nl "<widget> komt hier") with "Column <c>, row <r> · <w> wide, <h> high · nothing shifts" (nl "Kolom <c>, rij <r> · <w> breed, <h> hoog · niets schuift"). Where those cells are taken, the last part SHALL read "widgets below move down" (nl "widgets eronder schuiven omlaag"). A drop SHALL emit `drop` with `{x, y, w, h, makeRoom}`. Escape or a drop outside the grid SHALL emit `cancel`. The outline SHALL NOT change the grid itself; the host places the widget.

#### Scenario: Over free cells
- **GIVEN** a 12-column grid where column 7, row 3 is free for 4 by 3 cells
- **WHEN** the Calendar card is dragged over column 7, row 3
- **THEN** a dashed outline of 4 by 3 cells shows "Calendar goes here" and "Column 7, row 3 · 4 wide, 3 high · nothing shifts"
- **AND** no widget on the grid has moved

#### Scenario: The drop names the spot
- **GIVEN** the outline over column 7, row 3
- **WHEN** the user drops
- **THEN** the outline emits `drop` with `{x: 6, y: 2, w: 4, h: 3, makeRoom: false}`

#### Scenario: A grid with another row height
- **GIVEN** a grid with a row height of 40 px instead of 80 px
- **WHEN** a 4 by 2 card is dragged over it
- **THEN** the outline is 80 px high plus the grid's margins, matching the cells it names

### Requirement: Add at… places a card without a mouse (REQ-SWG-008)

Enter on a focused card, or Add at… in the tray, SHALL open a WAI-ARIA menu "Add <widget> at" (nl "<widget> toevoegen op") with, in this order: "First free spot: column <c>, row <r>" (nl "Eerste vrije plek: kolom <c>, rij <r>"), "Top, the dashboard shifts down", "Bottom, after <last widget>" and "Choose column and row…". The computed spots SHALL be in the item labels. Choosing a spot SHALL emit `add` with that spot. "Choose column and row…" SHALL emit `drag-start` with `keyboard: true` so the host activates the outline, which then moves with the arrow keys, places with Enter and returns to the card with Escape. The spots SHALL be computed by `src/utils/widgetPlacement.js` from `placements` and `columns`.

#### Scenario: First free spot by keyboard
- **GIVEN** the first free spot for 4 by 3 is column 7, row 3
- **WHEN** the user tabs to the Calendar card and presses Enter
- **THEN** the menu "Add Calendar at" opens with "First free spot: column 7, row 3" first
- **AND** choosing it emits `add` with `{x: 6, y: 2, w: 4, h: 3, makeRoom: false}`

#### Scenario: The bottom names the last widget
- **GIVEN** a page whose last widget, "Welkom", ends at row 4
- **WHEN** the user presses Enter on the Kop card
- **THEN** the third item reads "Bottom, after Welkom"

### Requirement: A card's miniature is the widget, scaled down (REQ-SWG-009)

The library SHALL provide `CnWidgetMiniature`. For a card whose `miniature` names a registry `type`, it SHALL mount that entry's `renderer` with its `sampleContent` and `preview: true`, scaled down inside a fixed frame. The frame SHALL be hidden from assistive technology, SHALL be inert and SHALL take no focus or click. The miniature SHALL render when its card comes into view. A type without `sampleContent`, or one whose renderer throws, SHALL show the card's icon in the frame. A card MAY bring its own miniature through the `#miniature="{card}"` slot.

#### Scenario: A miniature sends no request
- **GIVEN** a registry entry with a renderer that fetches data unless `preview` is set, and `sampleContent`
- **WHEN** its card scrolls into view in the picker
- **THEN** the miniature shows the sample content and no request was sent

#### Scenario: No sample content
- **GIVEN** a registry entry without `sampleContent`
- **WHEN** its card renders
- **THEN** the frame shows the card's icon

### Requirement: A host adds its own parts through slots (REQ-SWG-010)

The picker SHALL offer the slots `#before-search` (above the search field), `#after-sections` (below the last section) and `#card-form="{card, back}"`. Choosing a card with `opensForm: true` SHALL emit `card-form` and show the slot's content in the place of the cards until `back` is called. Without slot content the picker SHALL render none of these areas.

#### Scenario: A form inside the window
- **GIVEN** a host card "App or link tile" with `opensForm: true` and a `#card-form` slot
- **WHEN** the user chooses that card
- **THEN** the picker emits `card-form` and shows the host's form where the cards were
- **AND** calling `back` shows the cards again

#### Scenario: No slots, no empty areas
- **GIVEN** a host that passes no slot content
- **WHEN** the picker opens
- **THEN** nothing is rendered above the search field or below the last section

### Requirement: The picker meets the library's hygiene gates (REQ-SWG-011)

`CnWidgetPicker`, `CnWidgetDropOutline`, `CnWidgetMiniature` and the `widgetPlacement` helpers SHALL be exported from the barrels, SHALL each have a docs page, SHALL have full prop, event and slot JSDoc, SHALL use `cn-` prefixed classes and Nextcloud CSS variables only, and SHALL render their strings through the library's `t()` with entries in `l10n/en.json` and `l10n/nl.json`. Cards SHALL have square corners in the board look (`border-radius: 0`); fields and buttons keep 4 px.

#### Scenario: Docs and JSDoc
- **WHEN** `npm run check:docs` and `npm run check:jsdoc` run
- **THEN** both pass with the three new components at full coverage

#### Scenario: Dutch reader
- **GIVEN** a reader whose language is `nl`
- **WHEN** the picker opens
- **THEN** its title reads "Widget toevoegen" and its search field "Widgets zoeken"
