# next-action-color-board-look Specification

## Purpose

TBD - created by archiving change next-action-color-board-look. Update Purpose after archive.

## Requirements

### Requirement: the bordered next-action colour holds under the board look

Under `.cn-look-board`, a bordered `nextAction` link button MUST take its text colour from `--cn-next-action-color`, outranking the board look's link-button ink, and MUST use `var(--color-main-text)` when the variable is unset.

#### Scenario: LpTeamLead Termijnen in gevaar
- GIVEN a board-look page whose Termijnen in gevaar placement sets `--cn-next-action-color` to the KvK default text colour
- AND the theme sets `--color-main-text` to petrol on tertiary buttons
- WHEN a row draws its Actie button
- THEN the label is #343434

#### Scenario: no variable
- GIVEN a board-look page that does not set the variable
- THEN the button's colour is `var(--color-main-text)`, as today
