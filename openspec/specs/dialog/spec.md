# dialog Specification

## Purpose

TBD - created by archiving change board-choice-card-fields-under-the-text. Update Purpose after archive.

## Requirements

### Requirement: A board dialog's chosen option shows its fields 12px under its text

In a board dialog, the chosen option's fields SHALL start 12px under the option's description, and their labels SHALL sit on the normal line.

#### Scenario: suspending a case
- **THEN** "Reden" sits 12px under "De termijn staat stil tot het antwoord er is"

### Requirement: A board dialog's footer starts on the body's bottom padding

In the board look a dialog's footer SHALL carry no margin, whatever order the stylesheets load in.

#### Scenario: next step dialog
- **THEN** the footer's hairline sits 20px under the body's last row
