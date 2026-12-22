# chart-bar-list-flag Specification

## Purpose

TBD - created by archiving change chart-bar-list-flag. Update Purpose after archive.

## Requirements

### Requirement: a bar list can flag rows by a second filter

A `bar-list` chart whose `dataSource.groupBy` carries `flag: { filter }` MUST read a second grouped count with `flag.filter` added to the source filter, and for each row with at least one flagged record MUST draw the bar fill in the flag tone (`error` unless `tone: 'warning'`) and the flagged count before the row's value. A row without flagged records, a chart without `flag`, or a failed flag read MUST draw as before.

#### Scenario: LpTeamLead Werkvoorraad per medewerker
- GIVEN open cases grouped by assignee: Yusuf Demir 9, Iris Brouwer 6
- AND `flag.filter` `{ deadline: { lt: '@today' } }` matches one case of Iris Brouwer
- WHEN the bar list draws
- THEN Iris Brouwer's bar is drawn in the error colour and her value reads "1 6" with the 1 muted
- AND Yusuf Demir's bar keeps the primary colour and reads "9"

#### Scenario: no flag
- GIVEN a bar list without `groupBy.flag`
- THEN one grouped read is made and no row is flagged
