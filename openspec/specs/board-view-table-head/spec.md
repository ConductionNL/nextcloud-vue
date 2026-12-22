# board-view-table-head Specification

## Purpose

TBD - created by archiving change board-view-table-framed. Update Purpose after archive.

## Requirements

### Requirement: A framed board view table is the board's framed card table

In the board look a `viewTable` inside a `viewTableContainer` SHALL inset its first and last cells 18px, pad its rows
12px and draw a hairline under each row but the last. The Nextcloud look SHALL be unchanged.

#### Scenario: PqService "Opbouw in stappen"

- **GIVEN** the service detail page in the board look
- **THEN** the steps table's "#" column starts 18px inside the frame and each row is 41.5px, as the board draws it

### Requirement: A board view table is the board's card table

In the board look a `viewTable` head cell SHALL be 14px at 600 with a 1.2 line height in the muted text colour, on the
board's table head ground, padded 10px 12px, with no rule under it. Its body cells SHALL be 14px with a 1.2 line height,
padded 11px 12px, with a hairline above each row. The Nextcloud look SHALL be unchanged.

#### Scenario: PqService "Opbouw in stappen"

- **GIVEN** a service with steps in the board look
- **THEN** the steps table head reads 14px at 600 on the board's head ground, not 15px at 500 on grey
