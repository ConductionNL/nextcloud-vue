# buildiq-edit-shell Delta: shared-widget-gallery

**Status**: draft
**Scope**: a public-safe buildiq square in `@conduction/nextcloud-vue/public`, for a host that renders a page without a manifest editor and without Nextcloud's runtime (a portal page). Ruben's rule of 18 Oct 2026: arranging a page lives under the buildiq button, and apps get no layout button of their own.

## ADDED Requirements

### Requirement: A public-safe buildiq square opens a host-supplied menu (REQ-SWG-015)

The public entry `@conduction/nextcloud-vue/public` SHALL export `CnBuildiqSquare`: a square button with the bundled buildiq glyph on the buildiq orange (`var(--cn-buildiq-color, var(--c-orange-knvb, #f36c21))`, #c64e0b in the board look). Activating it SHALL open a menu of the host's `actions` (`{key, label, disabled?, href?}`). An action with `href` SHALL be a link. Any other action SHALL emit `action` with its key and close the menu. The square SHALL take its accessible name and every string as props. It SHALL render nothing at all, not a hidden element, unless `available` is true. It SHALL import nothing from `@nextcloud/*`, so `npm run check:public-safe` keeps passing.

#### Scenario: Unavailable means absent
- **GIVEN** `available` is false
- **WHEN** the square is mounted
- **THEN** the document holds no element of it

#### Scenario: An action reaches the host
- **GIVEN** `available` is true and actions "Pagina bewerken" (`edit`) and "Alle pagina's" (with an `href`)
- **WHEN** the user opens the square and chooses "Pagina bewerken"
- **THEN** the square emits `action` with `edit` and the menu closes
- **AND** "Alle pagina's" is a link to its `href`

#### Scenario: The public entry stays public-safe
- **WHEN** `npm run check:public-safe` runs after the square is added
- **THEN** it passes

### Requirement: The buildiq square's menu works from the keyboard (REQ-SWG-016)

The square SHALL carry `aria-haspopup="menu"` and `aria-expanded`. Down or Enter SHALL open the menu on its first enabled item and Up on its last. In the menu, Up and Down SHALL move between items and wrap, Home and End SHALL go to the first and last, and Escape SHALL close the menu and return focus to the square. A disabled action SHALL be announced as disabled and skipped by the arrow keys. While the host says it is editing (`editing` prop), the square SHALL show its pressed state.

#### Scenario: Escape returns focus
- **GIVEN** the menu is open with focus on its second item
- **WHEN** the user presses Escape
- **THEN** the menu closes and focus is on the square

#### Scenario: A disabled item is skipped
- **GIVEN** actions "Pagina bewerken", "Widget toevoegen…" (disabled) and "Menu…"
- **WHEN** the user presses Down from "Pagina bewerken"
- **THEN** focus moves to "Menu…"
