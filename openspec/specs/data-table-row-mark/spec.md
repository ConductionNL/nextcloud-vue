# data-table-row-mark Specification

## Purpose

TBD - created by archiving change row-mark-muted-when. Update Purpose after archive.

## Requirements

### Requirement: A row mark can be muted by a condition on the row
CnObjectListWidget's `content.rowMark` SHALL accept an optional `mutedWhen` condition (or list of conditions); a row on
which it holds SHALL draw the `muted` mark in `--cn-row-mark-muted` instead of its date's state. Without `mutedWhen`
the marks SHALL be unchanged.

#### Scenario: A paused case is grey whatever its deadline
- GIVEN `rowMark` `{ field: "deadline", mutedWhen: { field: "pauseWaitingOn", op: "notEmpty" } }`
- WHEN a row's deadline is past and its `pauseWaitingOn` is "initiator"
- THEN the row draws the muted mark, not the overdue one

#### Scenario: A row the condition does not hold on keeps its date state
- GIVEN the same rule
- WHEN a row's deadline is past and `pauseWaitingOn` is empty
- THEN the row draws the overdue mark

#### Scenario: No mutedWhen, no change
- GIVEN `rowMark` `{ field: "deadline" }`
- WHEN any row renders
- THEN its mark is the date state as before

### Requirement: A row can carry a mark in the colour of its state
CnDataTable MUST draw, for every row its `rowMark` function names `overdue`, `soon` or `ok`, a decorative 4px bar at
the start of the row's first data cell in that state's colour, and MUST draw none for any other value or without the
prop.

#### Scenario: a list of due items
- GIVEN an object list widget with `content.rowMark: { field: "deadline" }`
- WHEN a row's deadline has passed
- THEN its first cell starts with a bar in `--cn-row-mark-overdue` (default the error colour)
- AND a row due within 3 days draws `--cn-row-mark-soon`, a later one `--cn-row-mark-ok`
- AND a row without a readable deadline draws no bar

#### Scenario: no row mark configured
- GIVEN a table without `rowMark`
- THEN no row draws a mark and its cells keep their padding
