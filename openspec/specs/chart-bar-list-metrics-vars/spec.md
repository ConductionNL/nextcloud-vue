# chart-bar-list-metrics-vars Specification

## Purpose

TBD - created by archiving change chart-bar-list-metrics-vars. Update Purpose after archive.

## Requirements

### Requirement: a host can set the bar-list row metrics through CSS variables

The `bar-list` chart MUST read its row gap (`--cn-chart-bar-list-gap`), line columns (`--cn-chart-bar-line-columns`), track height (`--cn-chart-bar-track-height`), track radius (`--cn-chart-bar-track-radius`) and value weight (`--cn-chart-bar-value-weight`) from CSS variables, and MUST draw what it draws today when a variable is unset.

#### Scenario: LpTeamLead Werkvoorraad per medewerker
- GIVEN a bar list with avatars inside a placement that sets `--cn-chart-bar-list-gap: 20px`, `--cn-chart-bar-track-height: 12px`, `--cn-chart-bar-track-radius: 0`, `--cn-chart-bar-value-weight: 500` and `--cn-chart-bar-line-columns: 170px minmax(0, 1fr) 56px`
- WHEN it draws
- THEN the rows are 48px apart (28px avatar plus 20px), the tracks are 12px high and straight, and the values sit in a 56px column at weight 500

#### Scenario: no variables
- GIVEN a bar list in a placement that sets none of the variables
- THEN its gap, columns, track and value weight are those of its variant today
