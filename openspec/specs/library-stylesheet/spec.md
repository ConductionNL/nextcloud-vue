# library-stylesheet Specification

## Purpose

Overlays teleported to `<body>` follow the board look without making every DOM insert restyle the whole page.

## Requirements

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

### Requirement: The library stylesheet is on a page once, the newest build winning

The published ESM entry SHALL install the library stylesheet as one `<style data-cn-library>` element per page. When
a build with a later build time installs, it SHALL replace that element's stylesheet; a build that is older or the
same SHALL leave it as it is.

#### Scenario: An older build loads after a newer one

- **GIVEN** a page where a newer build installed its stylesheet
- **WHEN** an older build's bundle runs
- **THEN** the page still holds one library stylesheet, the newer one

#### Scenario: A newer build loads after an older one

- **GIVEN** a page holding an older build's stylesheet
- **WHEN** a newer build's bundle runs
- **THEN** the page holds one library stylesheet, the newer one

### Requirement: Component scope ids follow the component's source

The published build SHALL scope a component's styles with an id derived from the component's path and source, so two
builds whose component differs never share a scoped selector.

#### Scenario: A changed component

- **GIVEN** two library builds in which CnObjectListWidget differs
- **WHEN** both are on one page
- **THEN** each build's CnObjectListWidget rules match only its own elements
