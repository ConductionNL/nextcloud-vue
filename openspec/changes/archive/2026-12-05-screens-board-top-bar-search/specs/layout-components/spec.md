# layout-components Delta: screens-board-top-bar-search

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [screens-board-top-bar-search](../../)

## Purpose

The top bar's search field says what the app's search finds, and the brand
block has the board's width.

## ADDED Requirements

### Requirement: The board look names what the header search finds

Under the board look, when the manifest declares `nav.searchPlaceholder` and
Nextcloud's `#header` exists, `CnAppRoot` SHALL show the translated line as
the text of the resting search field's label (`.unified-search-input__label`).
The library SHALL change only that text: it SHALL NOT add, move or remove an
element Nextcloud drew, and SHALL keep Nextcloud's text node where there is
one. When Nextcloud re-renders the field, the line SHALL be shown again. On
unmount Nextcloud's own line SHALL be restored. Without the board look,
without the key, or without `#header`, the field SHALL keep Nextcloud's line.

#### Scenario: dossiq's line

- **GIVEN** dossiq under the board look with `nav.searchPlaceholder: "Search cases, documents or contacts"` and a Dutch translation "Zoek zaken, documenten of contacten"
- **WHEN** a dossiq page renders for a Dutch user
- **THEN** the top bar's search field reads "Zoek zaken, documenten of contacten"

#### Scenario: Nextcloud re-renders the field

- **GIVEN** the app's line on the field
- **WHEN** Nextcloud replaces the field
- **THEN** the new field shows the app's line again

#### Scenario: Leaving the app

- **GIVEN** the app's line on the field
- **WHEN** the app root unmounts
- **THEN** the field shows Nextcloud's own line

@e2e exclude Jest drives a Nextcloud 34 header fixture (tests/components/CnHeaderSearchLabel.spec.js); the live check is the DqZaken top-bar pixel diff.

## MODIFIED Requirements

### Requirement: The board look draws the brand block in the Nextcloud header

Under the board look, when a brand is declared (`CnAppRoot` prop `brand`, else
`manifest.nav.brand`), its `placement` is not `"nav"` and Nextcloud's `#header`
exists, `CnAppRoot` SHALL render a `CnBrandBar` that places a block at the
start of `#header`, before Nextcloud's own content. The block SHALL be a 237px
brand link followed, 12px on, by a 1px by 28px divider (250px in all), as
`dossiq/DqKop` draws it. The brand link SHALL have
padding 0 6px, radius 8px and 10px between the emblem and the text, and be at
least 48px high. The emblem SHALL be 34px high. The organisation (`caption`)
SHALL be 13px above the app name (`name`), which SHALL be 18px at weight 700.
The library SHALL add exactly one node of its own to the header and SHALL NOT
move, edit or remove a node Nextcloud drew. When Nextcloud re-renders the
header the library SHALL put its same node back and SHALL NOT add a second.
When `#header` is absent, or disappears, the bar SHALL NOT render and
`CnAppNav` SHALL draw the brand block. Without the board look, or without a
brand, `CnAppRoot` SHALL render exactly as before.

#### Scenario: An app without CnAppNav gets the block

- **GIVEN** an app under the board look that declares `nav.brand` with an emblem, a caption and a name and replaces the navigation through the `menu` slot
- **WHEN** it renders in a page with a Nextcloud header
- **THEN** the start of the header shows the block with the emblem, the organisation and the app name

#### Scenario: Nextcloud re-renders its header

- **GIVEN** the block in the header
- **WHEN** Nextcloud replaces the header's children
- **THEN** exactly one block is in the header again, at its start

#### Scenario: No header

- **GIVEN** the board look and a page without `#header`
- **WHEN** the shell renders
- **THEN** the navigation draws the brand block and nothing else does

#### Scenario: Without the board look nothing moves

- **GIVEN** the same manifest without `look: "board"`
- **WHEN** it renders
- **THEN** the header is untouched and `CnAppNav` draws the brand block as before

#### Scenario: The block's width

- **GIVEN** the brand block in the header
- **WHEN** it renders
- **THEN** the brand link is 237px wide and the divider starts 12px after it

@e2e include Measure the brand link width (237px), the divider 12px after it and emblem height (34px) in the header against dossiq/DqKop.
