# board-dialog-multiselect-field Specification

## Purpose

TBD - created by archiving change board-dialog-multiselect-field. Update Purpose after archive.

## Requirements

### Requirement: a multiple select in a board dialog is the board's 40px field

In a board dialog a multiple NcSelect MUST draw a 40px-high, 1px edge on its toggle, so its chosen chips sit inside the field, and its search MUST NOT draw a second edge. When it has focus the toggle MUST show a visible focus indication: the edge in the text colour and the outline ring.

#### Scenario: sharing a saved view with two or more people
- GIVEN the share dialog of a saved view in the board look with three chosen sharees
- THEN the three chips sit inside the field's 1px edge
- AND when the search has focus the edge turns the text colour and the ring shows

### Requirement: a board dialog multiple select lines up with a single select

In a board dialog a multiple NcSelect with an input label MUST place its label and its field at the same heights as a single NcSelect's: the select SHALL make 23px of room above its toggle and its label SHALL end 6px above the toggle's edge (a single select's label ends 4px above its 2px focus inset), so a multiple and a single select side by side have their labels and their edges on one line.

#### Scenario: Opens in beside Drill-down levels
- GIVEN launchpad's Dashboard settings → Details in the board look
- THEN the "Opens in" and "Drill-down levels" labels start at the same height
- AND their fields' top edges are at the same height

#### Scenario: Rule type beside Groups
- GIVEN launchpad's Who sees this widget? with a new Group rule
- THEN the "Rule type" and "Groups" labels and fields line up
