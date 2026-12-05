# library-stylesheet Delta: board-overlay-flag

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-overlay-flag](../../)

## Purpose

Overlays teleported to `<body>` follow the board look without making every DOM insert restyle the whole page.

## ADDED Requirements

### Requirement: Teleported overlays follow the board look without a body :has() rule

The library stylesheets SHALL NOT hold a rule whose subject compound is `body` with `:has()`. The rules that style
overlays teleported to `<body>` in the board look SHALL be scoped by the attribute `data-cn-board-overlays` on
`<html>`, with the same specificity as the `body:has()` scope they replace. The library SHALL keep that attribute set
exactly while the page holds an element with class `cn-look-board` and none with class `cn-look-nextcloud`, from the
first board-look surface's first render on, and SHALL update it before the browser renders a change.

#### Scenario: A board-look app opens a menu

- **GIVEN** a page whose app root draws the board look
- **WHEN** the user opens an actions menu
- **THEN** `<html>` carries `data-cn-board-overlays` and the menu draws as the board menu card

#### Scenario: A page in the Nextcloud look inside a board-look app

- **GIVEN** a board-look app showing a page that sets the Nextcloud look
- **WHEN** a menu opens on that page
- **THEN** `<html>` does not carry `data-cn-board-overlays` and the menu keeps Nextcloud's own style
