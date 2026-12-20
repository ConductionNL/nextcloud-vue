# next-step-card Specification

## Purpose

TBD - created by archiving change next-step-card-straight-accent. Update Purpose after archive.

## Requirements

### Requirement: The next-step card's accent edge never bends round a corner
The next-step card SHALL be square whenever it draws its coloured accent edge, in every look.

#### Scenario: Default look
- **GIVEN** a CnNextStepCard without a look
- **THEN** its border-radius is 0 and its accent edge is a straight 4px bar

#### Scenario: Board look
- **GIVEN** a CnNextStepCard under the board look
- **THEN** `.cn-look-board .cn-next-step-card--board` sets border-radius 0
