---
status: reviewed
---

# Data table Specification

## Purpose

CnDataTable draws the rows of an index page: columns, row marks, row icons and empty cells.

---

## Requirements

### Requirement: A board table's leading icon sits on a tile

In the board look a table's leading row icon SHALL be drawn as an 18px glyph on a 32px tile with radius 8, toned by
the page's `rowIconTone` (`primary` by default, `teal`, `neutral`), 12px before the next cell's content.

#### Scenario: DqOrganisaties

- **GIVEN** the organisations list with `rowIcon: "Domain"` and `rowIconTone: "teal"`
- **THEN** each row's icon sits on a teal tile and the name starts 12px after it

### Requirement: A board avatar cell draws the initials chip

In the board look an avatar cell SHALL draw the person's initials chip, never the Nextcloud avatar picture, sized by
`widgetProps.size` and toned light primary, or grey with `widgetProps.tone: "neutral"`. A grey chip of 32px or less
SHALL set its initials at 12px, a larger one at 13px. The Nextcloud look SHALL keep the avatar picture.

#### Scenario: DqTaken

- **GIVEN** a task held by pieter (Pieter Jansen), in the board look
- **THEN** the Behandelaar cell reads a "PJ" chip and "Pieter Jansen", with no avatar picture

#### Scenario: PqLeads owner

- **GIVEN** the leads list in the board look, its owner column a grey 28px chip
- **THEN** the owner "JB" chip sets its initials at 12px


### Requirement: A board index column can wrap its value

In the board look, an index table cell SHALL show its value on one line cut with an ellipsis, unless its column sets
`cellClass: "cn-cell--wrap"`; such a cell SHALL wrap its value over as many lines as it needs, breaking inside a word
only when the word alone does not fit.

#### Scenario: DqTaken task title

- **GIVEN** the Tasks index in the board look with `{ key: "title", width: "150px", cellClass: "cn-cell--strong cn-cell--wrap" }`
- **AND** a task titled "Bezwaarschrift aanvullen bij de indiener"
- **THEN** the title shows in full over three lines, not "Bezwaarschrift a..."
