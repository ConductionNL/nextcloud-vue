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

### Requirement: a board stat tile can carry its icon in a square at the start

Under the board look, a stat tile with `content.iconPlacement: "start"` and an icon MUST draw the icon in a 40px square with 8px corners before the label and the number, with a 22px glyph, 14px from the body, tinted by the tile's state, and MUST NOT draw the glyph before the label. Without the board look the key MUST have no effect.

#### Scenario: LpDemo counter
- GIVEN the board look and a tile with `icon` and `iconPlacement: "start"`
- THEN a 40px square sits left of the label and the number, tinted primary light

#### Scenario: Nextcloud look
- GIVEN no board look and `iconPlacement: "start"`
- THEN no square is drawn

### Requirement: a stat tile without a source can show a fixed value

A stat tile without a `source` MUST show `content.staticValue` as its value when it is a number, and MUST NOT send a request for it. Any other `staticValue` MUST leave the dash.

#### Scenario: showcase counter
- GIVEN a tile with no source and `staticValue: 14`
- THEN it shows 14 and asks nothing

### Requirement: A stat value shrinks instead of clipping

When a stat tile's numeric value is wider than its value row, the value's font SHALL step down until it fits, re-measured when the value or the row's size changes, and SHALL NOT go below 14px. At 14px a value that still does not fit SHALL wrap rather than be clipped. A value that fits SHALL keep its own size, and a text value SHALL keep its own wrapping.

#### Scenario: Pipeline value at 1100 wide

- **GIVEN** a stacked board stat tile in a 162px cell whose value is € 1,012,400
- **THEN** the whole value shows inside the tile at less than 28px
- **AND** a tile beside it whose value is 12 shows it at 28px

### Requirement: A stat tile can name a missing earlier period

When a stat tile's content sets `previousField` and `noPreviousText` and does not set `deltaField`, and the loaded payload's previous value is missing, not numeric or `0`, the tile SHALL show `noPreviousText`, translated, where the trend sublabel stands. When the previous value is a non-zero number the trend SHALL show as before, and without `noPreviousText` no sublabel SHALL show.

#### Scenario: First month

- **GIVEN** a stat tile with `previousField: "previous"` and `noPreviousText: "No earlier period to compare with"`
- **WHEN** the endpoint answers `{ "value": 12, "previous": 0 }`
- **THEN** the tile shows 12 with "No earlier period to compare with" beneath it and no trend arrow
