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

### Requirement: A record's tasks show as a table with their summary and New task in the header

A `tasks` widget with `objectUuid` SHALL list every task on that record (with `includeDone`, the finished ones after the
open ones). With `variant: 'table'` it SHALL draw task, handler, deadline, status and the row's verbs (claim on a pooled
task; complete on the viewer's own task, or on any open task with `completeAny`; cancel with `cancel`), and SHALL report
its summary as the card's subtitle and, with `create`, a primary "New task" action that opens a form posting an open task
on the record. `@objectId` in its view-all link's query SHALL read the page's record. The deadline column SHALL be headed by its own key, `Task deadline`, so an app can word it apart from a record's term.

#### Scenario: DqZaakTaken

- **GIVEN** a case with one open and three finished tasks and the table configured with `create`
- **THEN** the card reads "1 open, 3 klaar · op deadline gesorteerd" under its title, "Nieuwe taak" sits at the header's end, and the open task comes first with its Complete button
