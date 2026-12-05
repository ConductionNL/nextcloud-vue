## ADDED Requirements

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
