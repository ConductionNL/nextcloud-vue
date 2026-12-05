# object-list-widget Specification

## Purpose

TBD - created by archiving change cell-toggle-request. Update Purpose after archive.

## Requirements

### Requirement: A column can toggle a value through an endpoint

A column with `toggle` SHALL draw a switch cell that sends `{ [bodyKey]: on }` to the toggle's url, the row's `{field}`
and the page's `@objectId` filled in. With `updatesRecord` the answer SHALL become the page's record, and the cell SHALL
be read only while the record cannot be edited. A refused write SHALL put the cell back.

#### Scenario: Ticking a field into the case list

- **GIVEN** the fields table of case type ct-1 with a toggle on "In the list"
- **WHEN** the reader ticks Welstandsgebied
- **THEN** the list sends `{ "shown": true }` to `/apps/dossiq/api/case-types/ct-1/list-columns/welstandsgebied` and the page takes over the case type it answers

#### Scenario: A reader who cannot edit the case type

- **GIVEN** the page record cannot be edited
- **WHEN** the fields table draws "In the list"
- **THEN** each checkbox shows its state and cannot be changed

### Requirement: A list can be reordered by its order field

An object list with `reorder: { field }` SHALL show its rows in that field's order, let the reader move a row by dragging it or with Move up and Move down, renumber the rows, and write only that field, as a PATCH, on the rows whose number changed. It SHALL read out the row's new place, or the server's refusal, and SHALL start a new row last.

#### Scenario: Moving a status

- **GIVEN** statuses Intake (1, capacity 5), In behandeling (2), Afgerond (3)
- **WHEN** the reader moves In behandeling down
- **THEN** Afgerond gets order 2 and In behandeling order 3 by PATCHes of `order` alone, and Intake is not written and keeps capacity 5

### Requirement: An order is unique among its siblings

A form field with `unique` SHALL refuse, when the reader saves, a value another stored object already has among the objects its filter matches, showing the clash on the field.

#### Scenario: Two statuses with order 2

- **GIVEN** a status with order 2 in the same case type
- **WHEN** the reader saves another status with order 2
- **THEN** the form shows "Order is already used; choose another value." and does not save
