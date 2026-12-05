# record-list (delta)

## ADDED Requirements

### Requirement: A grouped record list can keep its group heading in view

A record list with `groupBy` MAY set `stickyGroupHeadings: true`. The heading of a group MUST then stay at the top of the scroll area while that group's rows scroll under it, until the next group's heading reaches the top. Without it the headings MUST scroll with the rows.

#### Scenario: Overdue stays in view

- GIVEN My work on a phone with its items grouped by due date and `stickyGroupHeadings: true`
- AND the Overdue group holds more rows than fit the screen
- WHEN the agent scrolls through it
- THEN the "Overdue" heading stays at the top until the "Today" heading takes its place
