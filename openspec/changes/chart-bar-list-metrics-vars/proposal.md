# A host can set the bar-list row metrics

## Why
Board kvk/LpTeamLead draws its two bar lists ("Werkvoorraad per medewerker", "Doorlooptijd per zaaktype") with rows 48px and 40px apart, a 12px straight track, a 56px value column and values at weight 500. The library bar list fixes these per variant (10/12/14px gap, 14px rounded track, value column as wide as its content, weight 600), so a dashboard cannot match the board without changing every other bar list.

## What changes
- CnChartWidget bar-list rules read CSS variables, each falling back to what the variant draws today:
  - `--cn-chart-bar-list-gap` (row gap; default 10px, wide 12px, avatars 14px)
  - `--cn-chart-bar-line-columns` (label, track and value columns of the default and wide lists)
  - `--cn-chart-bar-track-height` (14px, wide 12px) and `--cn-chart-bar-track-radius` (4px, wide 6px)
  - `--cn-chart-bar-value-weight` (600)
- Unset, nothing changes: Zuiddrecht, La Frankendesk and every other bar list draw as before.
