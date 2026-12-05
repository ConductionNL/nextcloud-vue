# object-list-header-count Specification

## Purpose

TBD - created by archiving change object-list-header-count. Update Purpose after archive.

## Requirements

### Requirement: An object list can report its total beside its card title
CnObjectListWidget with `content.headerCount: true` MUST report its total as `count` in its `header` event; without it
the event MUST carry no `count`.

#### Scenario: Six cases at risk
- GIVEN an object list with `headerCount: true` that read 6 rows with total 6
- WHEN it reports its header
- THEN the header carries `count: 6` and the dashboard card draws 6 after its title

#### Scenario: Option off
- GIVEN an object list without `headerCount`
- THEN its header carries no `count` and the card draws no total

### Requirement: The card's total can be drawn as plain text
The dashboard count chip MUST read `--cn-widget-count-*` custom properties and MUST keep today's chip look when they are
unset.

#### Scenario: Grey number after the title
- GIVEN a placement whose cssVars set the count background transparent, padding 0, colour maxcontrast, 15px, weight 400
- THEN the total renders as grey text after the title, without a chip

### Requirement: A next-action cell can be an outlined button
The `nextAction` cell widget with `widgetProps.bordered: true` MUST render its button with the
`cn-cell-renderer__next-action--bordered` class (white, 1px border, 32px high); without it the button MUST be unchanged.

#### Scenario: Rappel sturen as an outlined button
- GIVEN a "Termijnen in gevaar" Actie column with `widgetProps.bordered: true`
- THEN each row's action is an outlined 32px button
