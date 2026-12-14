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

### Requirement: The overlay flag is checked again only when a look surface changes

After the first check, the library SHALL look the page over again for `cn-look-board` and `cn-look-nextcloud`
elements only after a batch of DOM changes that adds or removes an element that has, or holds, one of those classes,
or that puts one of those classes on or off an element. Other DOM changes SHALL NOT make it query the document.

#### Scenario: Rows render on a board-look index page
- **GIVEN** a board-look app root on the page and the flag set
- **WHEN** a table inserts its rows
- **THEN** the library does not query the document for look surfaces and the flag stays set
- @e2e exclude {internal query count; covered by tests/utils/boardOverlayFlag.spec.js}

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

### Requirement: The board-look rules are active only where the board look is used

The published ESM entry SHALL install the board-look rules as their own stylesheet, directly after the library
stylesheet, that takes no part in style matching until a component on the page resolves the board look. A component
that resolves the board look SHALL switch those rules on before its first render. A board-look stylesheet installed
after that SHALL be active at once. The published `nextcloud-vue.css` files SHALL keep every rule; `css/index.css`
SHALL carry every rule except the board-look block.

#### Scenario: An app in the default look

- **GIVEN** a page whose apps all draw the Nextcloud look
- **WHEN** the library stylesheet is installed
- **THEN** the board-look stylesheet is on the page with `media="not all"`

#### Scenario: An app in the board look

- **GIVEN** an app whose manifest sets `look: "board"`
- **WHEN** CnAppRoot renders for the first time
- **THEN** the board-look stylesheet has no `media` attribute and `<html>` carries `data-cn-board-look`

#### Scenario: A newer build after the board look is in use

- **GIVEN** a page where the board look is in use
- **WHEN** a newer library build installs its board-look stylesheet
- **THEN** that stylesheet replaces the old one in place and is active

#### Scenario: A board-look app shows no unstyled frame

- **GIVEN** an app whose manifest sets `look: "board"`
- **WHEN** a page of it loads
- **THEN** no frame paints a `.cn-look-board` element while the board-look rules are off

### Requirement: An app bundle carries the board-look rules switched off

`css/index.css` SHALL import the library stylesheet without the board-look block. The published build SHALL carry the
block as text in `utils/boardLookSheet.js`. When a component switches the board look on and no board-look stylesheet
is on the page, the library SHALL add one with those rules, directly after the library stylesheet when that is a
`<style>`, and at the end of `<head>` when the app links it as a file.

#### Scenario: An app in the default look

- **GIVEN** an app that imports `css/index.css` and draws the Nextcloud look
- **WHEN** a page of it loads
- **THEN** no rule of the board-look block is in an active stylesheet on the page (component sheets outside the block,
  such as form-field.css and dialog.css, keep their own few opt-in `.cn-look-board` rules)

#### Scenario: An app in the board look

- **GIVEN** an app that imports `css/index.css` and whose manifest sets `look: "board"`
- **WHEN** CnAppRoot renders for the first time
- **THEN** a `<style data-cn-library-board>` with the board-look rules directly follows the library stylesheet
- **AND** no frame paints a `.cn-look-board` element before that sheet is active

#### Scenario: An app that links the library stylesheet

- **GIVEN** a board-look app that links the library stylesheet as `<link>` (the LibraryStylesheetCopy build)
- **WHEN** a component switches the board look on
- **THEN** `<style data-cn-library-board>` closes `<head>`, after the app's component styles
- **AND** a board-look rule wins over a component rule of equal specificity, as the boards draw it (a 16 px icon in a
  text button)

#### Scenario: The installer already put a board sheet on the page

- **GIVEN** a page where `library-style.js` installed `<style data-cn-library-board media="not all">`
- **WHEN** a component switches the board look on
- **THEN** that sheet loses its `media` attribute and no second board sheet is added
