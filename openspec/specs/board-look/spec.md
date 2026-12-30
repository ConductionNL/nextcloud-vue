# board-look Specification

## Purpose

TBD - created by archiving change board-map-rounded. Update Purpose after archive.

## Requirements

### Requirement: A map in a board card has rounded corners

In the board look a map widget that is not fullscreen SHALL have the board's
control radius and SHALL clip its tiles to it.

#### Scenario: a map in a board card

- **GIVEN** the board look is on and a map widget is not fullscreen
- **WHEN** the card renders
- **THEN** the map has the board's control radius and its tiles are clipped to it
