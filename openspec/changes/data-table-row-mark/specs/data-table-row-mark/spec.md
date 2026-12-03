## ADDED Requirements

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
