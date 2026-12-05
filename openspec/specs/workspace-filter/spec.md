# workspace-filter

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-start-card](../../changes/archive/2026-12-05-abstract-start-card/)

## Purpose

Let a workspace page declare its "start" card (title, guidance, an object picker that puts an object in focus) instead
of shipping an app component.

## Requirements

### Requirement: A workspace filter can draw a start card

With `content.layout: "start"` the `workspace-filter` widget SHALL draw `title` and `description` (through the host
translate function) left of its control, and `link` (`{ label, route | href }`) after the control, wrapping on a
narrow cell. Without `layout` it SHALL render as before.

#### Scenario: Contact starten

- **GIVEN** `layout: "start"`, a title, a description and an `objectSource`
- **WHEN** the dashboard renders
- **THEN** the title and description sit left of the picker on one row

### Requirement: A workspace filter can pick an OpenRegister object

With `content.objectSource` `{ register, schema, labelField? }` the control SHALL be an object picker that searches
OpenRegister on the server and writes the picked object's id to the `writes` key. When the workspace holds no value
and neither `default` nor `allLabel` is set, the widget SHALL select the first object the source lists; a failed read
SHALL select nothing. The picker SHALL have an accessible name (`ariaLabel`, else the title, else the label).

#### Scenario: The first client is in focus

- **GIVEN** an `objectSource` over clients and an empty workspace
- **WHEN** the widget mounts
- **THEN** the first client's id is written to the workspace key

#### Scenario: A pick moves the focus

- **WHEN** the user picks another client
- **THEN** its id is written to the workspace key and `change` is emitted

### Requirement: Every workspace filter style translates its texts

`CnWorkspaceFilterWidget` SHALL pass the label and every option label of its
`select` and radio styles, and their accessible names, through the injected
`cnTranslate`, as the chips and the switch do. The value an option writes SHALL
stay the declared value.

#### Scenario: A sort select in a bar

- **GIVEN** a bar whose sort select has the label "Sort" and the options "Deadline" and "Priority", and an app catalogue that answers "Sorteren", "Termijn" and "Prioriteit"
- **WHEN** the bar renders
- **THEN** the select reads "Sorteren" with the options "Termijn" and "Prioriteit", and choosing "Termijn" writes `deadline`
- @e2e e2e/workspace-filter-translate.e2e.js

### Requirement: A toggle can draw as a checkbox

A workspace-filter toggle with `control: "checkbox"` SHALL draw a checkbox instead of a switch and write the same on and off values.

#### Scenario: PqMijnWerk "Toon afgerond"
- GIVEN the lens bar declares the show-completed toggle with `control: "checkbox"`
- THEN it draws a checkbox, and checking it writes true to `showDone`

#### Scenario: Default
- GIVEN a toggle without `control`
- THEN it draws a switch
