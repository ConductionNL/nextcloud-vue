# board-card Specification

## Purpose

TBD - created by archiving change board-card-subtitle-gaps. Update Purpose after archive.

## Requirements

### Requirement: A board card's subtitle sits as the boards draw it

In the board look a body card's subtitle SHALL be 14px at line height 1.2, 3px under the title, and the card's content
SHALL start 12px under the subtitle. Side cards SHALL keep their own spacing.

#### Scenario: tasks card
- **GIVEN** the case's "Taken op deze zaak" card with its subtitle
- **THEN** the subtitle starts 3px under the title and the table 12px under the subtitle

### Requirement: A data card under a subtitle starts 14px under it

In the board look, a page card that holds a data grid and has a subtitle SHALL start the grid 14px under the subtitle.

#### Scenario: Zetels
- **THEN** "Behandelaar" sits 14px under "Wie het werk doet en wie ervoor staat"

### Requirement: A bare data grid is inset once
In the board look, a data grid rendered bare inside a section or a tab panel MUST take no padding of its own; the card around it provides the inset.

#### Scenario: Data grid in a section of a sections card
- GIVEN a sections card whose section holds a data widget
- WHEN the detail page renders in the board look
- THEN the first label starts at the card's own inline padding, 23px from the card edge

### Requirement: A sections card that opens on a data grid starts it 14px under the title
In the board look, a sections card whose first section has no heading and holds a data grid MUST start the grid 14px under the card title, as a data card does.

#### Scenario: Billing card of a contract
- GIVEN a sections card whose first section is a data widget without a section heading
- WHEN the detail page renders in the board look
- THEN the first label sits 14px under the card title
