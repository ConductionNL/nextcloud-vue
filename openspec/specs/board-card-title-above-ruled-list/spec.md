# board-card-title-above-ruled-list Specification

## Purpose

TBD - created by archiving change board-card-title-above-ruled-list. Update Purpose after archive.

## Requirements

### Requirement: A ruled list starts 6px under the card title

In the board look, a bordered dashboard card whose content is a list that rules above its first row (a record list with `ruleAbove`, a task list, a decision list) SHALL put that rule 6px under the title.

#### Scenario: DqMijnTeam Vastgelopen zaken

- **THEN** the rule above the first stalled case stands 6px under the card title

### Requirement: An app's own ruled list starts 6px under the card title

In the board look, a dashboard card whose content holds an element with the class `cn-board-ruled-rows` SHALL pad its header 6px at the bottom, as it does over a record list that rules above its first row.

#### Scenario: pipelinq My work
- **GIVEN** a bordered board dashboard card whose content is pipelinq's My work list marked `cn-board-ruled-rows`
- **THEN** the card header SHALL have a 6px bottom padding

@e2e exclude A stylesheet rule; the unit test reads it from look-board.css.
