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
