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
