# links-widget Specification

## Purpose

TBD - created by archiving change links-widget-tile-justify. Update Purpose after archive.

## Requirements

### Requirement: A placement can align tile content and colour tile labels

A links widget with `linkLayout: 'tile'` SHALL align each tile's icon and label along the tile by
`--cn-links-widget-tile-justify` (default `center`) and colour the label with `--cn-links-widget-tile-label-color`
(default inherited).

#### Scenario: Content at the top

- **GIVEN** a tile placement with `--cn-links-widget-tile-justify: flex-start`
- **WHEN** the row is taller than the tile content
- **THEN** the icon sits at the tile's top padding

#### Scenario: Default unchanged

- **GIVEN** a tile placement without these variables
- **THEN** the icon and label are centred and the label keeps the link colour

### Requirement: links can draw as cards with the address

With `content.linkLayout: "card-row"` each link MUST draw as a card with the icon in a 32px tinted square beside a bold label, and one muted line under the label: the link's `description`, else its address without scheme, `www.` and trailing slash. The form MUST offer the layout as "Card with address".

#### Scenario: Kennisbank
- GIVEN a link "Paspoort" to https://www.zuiddrecht.nl/paspoort/ without a description
- THEN its card reads "Paspoort" over "zuiddrecht.nl/paspoort"

### Requirement: A link badge is a widget text per language

CnLinksWidget SHALL declare `sections[].links[].badge` translatable, and CnLinksWidgetForm SHALL edit and keep it.

#### Scenario: A badge stored per language

- **GIVEN** a link whose badge is `{ "nl": "nieuw", "en": "new" }`
- **WHEN** a Dutch reader opens the page
- **THEN** the pill reads "nieuw"

#### Scenario: Saving the form keeps the badge

- **GIVEN** a link with a badge
- **WHEN** the form is saved without touching it
- **THEN** the badge is unchanged

### Requirement: The links widget's column count

CnLinksWidget SHALL lay out its links in `content.columns` columns, clamped to 1–8, with 3 when the value is not a
number.

#### Scenario: Eight tiles in one row

- **GIVEN** a links widget with eight links and `columns` 8
- **WHEN** it renders wider than the narrow breakpoint
- **THEN** the eight links stand in one row of eight equal columns

#### Scenario: Existing values unchanged

- **GIVEN** a links widget with `columns` from 1 to 6, or none
- **WHEN** it renders
- **THEN** it lays out as before
