# stat-tile-board-look Specification

## Purpose

TBD - created by archiving change board-kpi-badge-tile-size. Update Purpose after archive.

## Requirements

### Requirement: a board KPI tile with its badge at the end is padded and spaced as the board draws it

A board-look stacked KPI tile whose title carries its badge at the end MUST be padded 20px 22px, MUST put 8px between its lines and MUST set its figure at the font's normal line height.

#### Scenario: DqDashboard's KPI row
- GIVEN the five KPI tiles of DqDashboard, one of them with a two-line caption
- THEN the tiles are 153px tall

### Requirement: A board stat tile shows all its lines

Under the board look a stacked stat tile SHALL be at least as tall as its cell's content box and otherwise as tall as its content, so a tile whose label wraps SHALL NOT clip its label, its number or its caption. A tile that fits SHALL keep the cell's height.

#### Scenario: Afgehandeld deze maand at 1100 wide

- **GIVEN** a stacked board tile "Afgehandeld deze maand" with caption "september: 0" in a 162 x 118px card-fit cell
- **WHEN** its label wraps to two lines
- **THEN** the label, the number and the caption show inside the cell and the tile clips nothing

### Requirement: a board stat tile can carry its icon in a circle above the label

Under the board look, a stat tile with `content.iconPlacement: "top"` and an icon MUST draw the icon in a 42px circle above the label, with a 22px glyph, 10px over the label, tinted by the tile's state, and MUST NOT draw the glyph before the label. A tile without the key MUST keep the glyph before the label, and `"end"` MUST keep the 32px circle at the end of the label row.

#### Scenario: learniq Today tile
- GIVEN the board look and a tile with `icon` and `iconPlacement: "top"`
- THEN a 42px circle sits above the label, tinted primary light, warning for a warning tile

#### Scenario: dossiq tile unchanged
- GIVEN the board look and a linked tile without `iconPlacement`
- THEN the 18px glyph sits before the label and there is no circle

#### Scenario: Nextcloud look
- GIVEN no board look and `iconPlacement: "top"`
- THEN the tile renders its icon circle beside the body as before
