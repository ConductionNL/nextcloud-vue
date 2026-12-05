# A bar list can flag rows by a second filter

## Why
Board kvk/LpTeamLead "Werkvoorraad per medewerker" draws, per employee, the open cases as a bar and, when some of them are over their deadline, the whole bar in the error colour with the overdue count in muted text before the total ("1 6"). The library bar list draws one count per row and has no way to show a second count from the same grouping (coordinator fix list from reports/kvk/20261202-1215: "the red overdue part with its number").

## What changes
- CnChartWidget `dataSource.groupBy.flag: { filter, tone?, label? }` for a `bar-list` with the categorical groupBy form: a second grouped count with `flag.filter` added to the source filter, read beside the main one.
- A row with flagged records draws its fill in the flag tone (`error` default, `warning`) and the flagged count before its value, muted. CSS variables `--cn-chart-bar-flag-color`, `--cn-chart-bar-flag-count-color`, `--cn-chart-bar-flag-count-weight`.
- Without `flag` nothing changes; a failed flag read draws the rows unflagged.
