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

### Requirement: The task table can show dates, its own state words and a footer link

In the `table` variant, `dueFormat: "date"` SHALL show the deadline as a short date and an overdue open task SHALL keep
its overdue styling and a visually hidden "Overdue"; `stateLabels` SHALL word a state and `stateColors` SHALL colour it,
both keyed on the raw state; `viewAllPlacement: "footer"` SHALL draw the view-all link under the table and leave it
out of the card header. Without these keys the table SHALL draw as before.

#### Scenario: DqZaakTaken

- **GIVEN** an overdue open task due 18 Oct and a completed one
- **WHEN** the table shows with these keys
- **THEN** the open row reads "18 okt" in the overdue style with "In behandeling" in purple, the done row reads "Klaar",
  and "Alle taken van deze zaak in Taken" sits under the table

### Requirement: The record task table sorts and filters from its heads

With `content.sortable` a task table head SHALL sort the rows by its column, ascending then descending, the deadline by date. With `content.filterable` a head SHALL offer the column's values and keep the rows with the chosen ones.

#### Scenario: tasks of one handler
- **GIVEN** a case with tasks for Pieter and for Lars
- **WHEN** the handler ticks Lars under "Behandelaar"
- **THEN** only Lars's tasks remain

### Requirement: The task table can draw Cancel beside Complete

With `content.cancelInline: true` the task table SHALL draw Cancel ("Cancel", through the widget's translate) as a secondary button in the row's actions cell, beside Complete, wherever it offers Cancel, and SHALL leave the Cancel entry out of the row's menu. Without it Cancel SHALL stay in the menu.

#### Scenario: Cancel sits beside Complete

- **GIVEN** a task table with `content.cancelInline: true` and a task that may be cancelled
- **THEN** the row's actions cell shows Cancel as a secondary button beside Complete
- **AND** the row's menu has no Cancel entry

#### Scenario: Without the key Cancel stays in the menu

- **GIVEN** a task table without `content.cancelInline`
- **THEN** Cancel is an entry in the row's menu

### Requirement: The task table's summary can carry a note

`content.summaryNote` SHALL be appended to the table summary after " · ", through the widget's translate.

#### Scenario: The note follows the summary

- **GIVEN** a task table with `content.summaryNote` set
- **THEN** the table summary ends with " · " followed by the translated note
