# board-task-rows-as-drawn Specification

## Purpose

TBD - created by archiving change board-task-rows-as-drawn. Update Purpose after archive.

## Requirements

### Requirement: A board task row wraps as drawn

In the board look, a `CnTasksWidget` list with the subject and due line SHALL wrap a task's title and subject, set that
line at normal leading 4px under the title, and pad 20px under the list.

#### Scenario: DqMijnWerk "Mijn taken"

- **GIVEN** "Bezwaarschrift aanvullen bij de indiener" on "Bezwaar parkeerboete Havenstraat"
- **THEN** the title and the subject each wrap to two lines and the row is about 100px
