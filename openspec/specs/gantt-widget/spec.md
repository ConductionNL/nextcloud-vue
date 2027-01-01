# gantt-widget Specification

## Purpose

Records with a start and an end date are bars on a time axis, with their dependencies as arrows, groups that collapse to a summary bar, and dates that an editable chart can move by drag or keyboard.

## Requirements

### Requirement: Records are bars on a time axis and dependencies are arrows

A Gantt view over a schema with a start field, an end field and a dependency
field SHALL draw every record with both dates as a bar on a day, week or month
scale, and every dependency as an arrow from the record waited on to the one
that waits. A record without usable dates SHALL be listed as unplanned.

#### Scenario: a Gantt over tasks with dependencies
- **GIVEN** a Gantt widget over a schema with `startField`, `endField` and `dependsOnField`
- **WHEN** it renders
- **THEN** each record SHALL be a bar on a time axis
- **AND** each dependency SHALL be an arrow

### Requirement: A collapsed group is one summary bar

Records grouped by a parent SHALL sit under that parent's heading, and a
collapsed group SHALL show as one bar from its earliest start to its latest
end.

#### Scenario: collapsing a project
- **GIVEN** records grouped by a parent (project)
- **WHEN** the user collapses a group
- **THEN** it SHALL show as one summary bar from the earliest start to the latest end

### Requirement: A dragged bar saves its new dates and a refused save puts it back

On an editable Gantt, dropping a dragged bar SHALL save both dates moved by
the same whole number of days. When the save is refused, the bar SHALL go
back to where it was and the reason SHALL be announced.

#### Scenario: dragging a bar
- **GIVEN** the user drags a bar with `editable: true`
- **WHEN** they drop it
- **THEN** the new dates SHALL be saved
- **AND** a refused save SHALL put the bar back

### Requirement: A keyboard user moves a bar with the arrow keys

A focused bar on an editable Gantt SHALL move one day with the left or right
arrow key and one week with Shift, and the new dates SHALL be announced.

#### Scenario: moving a bar from the keyboard
- **GIVEN** a keyboard user
- **WHEN** they focus a bar
- **THEN** its dates SHALL be movable with the arrow keys
- **AND** the new dates SHALL be announced
