# board-index-row-gap-and-cell-buttons Specification

## Purpose

Match the index page's actions bar rows and a row's action buttons to the
dossiq list boards.

## Requirements

### Requirement: The board index bar and row buttons match the boards

In the board look an action button in a table cell SHALL be 34px tall. The
Nextcloud look SHALL be unchanged.

#### Scenario: Row action buttons

- **GIVEN** a table column whose cells render action buttons
- **WHEN** the table renders in the board look
- **THEN** each button is 34px tall
