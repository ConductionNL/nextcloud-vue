# Delta for status-list

## ADDED Requirements

### Requirement: The status pill can sit under the title
CnStatusList MUST accept `badgePosition` `end` (default) or `below`. With `below` each row MUST show the title and the
due date on its first line and the status pill followed by the detail on its second line. With `end` the row MUST be
drawn as before.

#### Scenario: Default row unchanged
- GIVEN a list without `badgePosition`
- WHEN it draws an item with a status
- THEN the pill sits at the end of the row as before

#### Scenario: Pill under the title
- GIVEN a list with `badgePosition` `below`
- WHEN it draws an item with a due date, a status and a detail
- THEN the first line holds the title and the due date, and the second the pill before the detail

### Requirement: Due dates can read relative to today
CnStatusList MUST accept `dueFormat` `label` (default) or `relative`. With `relative`, a due date that has not passed
MUST read as the reader's word for today or tomorrow (marked soon), as a weekday and date within the next seven days,
and as a date after that. An overdue item MUST keep its overdue text.

#### Scenario: Today and tomorrow
- GIVEN a list with `dueFormat` `relative` and today 22 November
- WHEN items are due 22 and 23 November
- THEN they read "today" and "tomorrow" and are marked soon

#### Scenario: Overdue stays overdue
- GIVEN the same list
- WHEN an open item was due 20 November
- THEN it reads "Overdue since 20 Nov" and is marked overdue
