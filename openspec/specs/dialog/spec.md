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

### Requirement: A board dialog's checkbox is the native box

In a board dialog, a checkbox that is not a button variant SHALL be drawn as an 18px square with a 2px corner: a grey 1px edge while open, and a primary fill with a white tick once checked. The component's glyph SHALL stay in place but be hidden.

#### Scenario: an open checkbox in a board dialog
- GIVEN a CnDialog in the board look with an unchecked NcCheckboxRadioSwitch
- WHEN it renders
- THEN the box is 18px with a grey 1px edge and the glyph is not visible

#### Scenario: a checked checkbox in a board dialog
- GIVEN the same checkbox, checked
- WHEN it renders
- THEN the box is filled in the primary colour with a white tick

### Requirement: A board dialog's transition field control is 40px high

In a board dialog, a transition input field SHALL draw its control at the board's field height (40px), with no wrapper
padding above or below it.

#### Scenario: Opschorten in the lifecycle dialog
- **GIVEN** the case lifecycle dialog in the board look, Opschorten chosen
- **THEN** the Reden, Dagen and terug-op controls are 40px high
