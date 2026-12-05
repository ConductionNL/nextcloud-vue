# record-task-table Specification

## Purpose

TBD - created by archiving change board-task-table-head-height. Update Purpose after archive.

## Requirements

### Requirement: The board task table head is 42px

In the board look a task table head with sort and filter SHALL be about 42px high (a 22px filter button), and the task name column SHALL take the spare width.

#### Scenario: case tasks
- **THEN** the head row is 42-43px high

### Requirement: A task's meta line in the table is drawn as the board draws it

In the board look a record's task table SHALL draw the meta line under a task's name at 13px on the normal line height, 2px under the name.

#### Scenario: Case tasks
- GIVEN the tasks of case 2026-0110 in the board look
- THEN "Documenten beoordelen" with its meta line is a 82px row, as on DqZaakTaken
