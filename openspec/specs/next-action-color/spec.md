# next-action-color Specification

## Purpose

TBD - created by archiving change next-action-color. Update Purpose after archive.

## Requirements

### Requirement: a host can set the bordered next-action button's text colour

The bordered `nextAction` cell button MUST read its text colour from `--cn-next-action-color` and MUST use `var(--color-main-text)` when the variable is unset.

#### Scenario: LpTeamLead Termijnen in gevaar
- GIVEN an object list whose Actie column is a bordered `nextAction`, in a placement that sets `--cn-next-action-color: var(--kvk-basis-color-default-color-default, var(--color-main-text))`
- WHEN a row draws its button
- THEN the label is #343434, whatever the theme sets as `--color-main-text` on tertiary buttons

#### Scenario: no variable
- GIVEN a bordered `nextAction` button in a placement that does not set the variable
- THEN its text colour is `var(--color-main-text)`, as today
