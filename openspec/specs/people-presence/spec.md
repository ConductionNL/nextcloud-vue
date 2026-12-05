# people-presence Specification

## Purpose

TBD - created by archiving change people-presence-in-header. Update Purpose after archive.

## Requirements

### Requirement: The presence count can go to the card header

CnPeopleWidget SHALL, when `content.presenceSummaryPlacement` is `header`, not draw the presence line and emit it as a
`header` event `{ note }`. Without it the line SHALL stay over the list and no `header` event SHALL be emitted.

#### Scenario: Count in the header

- **GIVEN** `presenceSummary: true` and `presenceSummaryPlacement: 'header'`, 2 of 3 people present
- **WHEN** the statuses load
- **THEN** no presence line shows over the list
- **AND** the widget emits `header` with note "2 of 3 present"

#### Scenario: Default unchanged

- **GIVEN** `presenceSummary: true` only
- **WHEN** the widget renders
- **THEN** "2 of 3 present" shows over the list and no `header` event is emitted
