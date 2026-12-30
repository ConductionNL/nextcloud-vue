# library-stylesheet Delta: board-look-sheet-in-app-bundles

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [board-look-sheet-in-app-bundles](../../)

## Purpose

An app bundle that never draws the board look does not pay for the board look's rules either.

## MODIFIED Requirements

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

## ADDED Requirements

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
