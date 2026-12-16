# status-list Specification

## Purpose

A short list of items with a status pill, a due date and counts per status.

## Requirements

### Requirement: A status list draws items with a status and a due date

`CnStatusList` SHALL draw each item with a title as a row: the title as a link when it has an `href`, a detail line,
the due date and a status pill. An `external` link SHALL open in a new tab with `noopener`. A due date before today
on an item that is not `done` SHALL read as overdue.

#### Scenario: Overdue case

- **GIVEN** a case due on 20 November and today 22 November
- **THEN** its row says "Overdue since 20 Nov" in the error colour

### Requirement: A status list can show counts per status

With `counts`, the list SHALL draw one pill with its number per status above the items.

#### Scenario: Counts

- **GIVEN** counts "Open 4" and "In behandeling 2"
- **THEN** both pills show above the items with their numbers

### Requirement: A status list says when it is empty or failed

Without items the list SHALL show its `emptyLabel`. With an `error` it SHALL show the error instead of the items.

#### Scenario: Empty

- **GIVEN** no items and the empty label "No cases assigned to you"
- **THEN** the list says "No cases assigned to you"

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
