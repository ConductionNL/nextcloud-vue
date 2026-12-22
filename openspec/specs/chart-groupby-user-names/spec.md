# chart-groupby-user-names Specification

## Purpose

TBD - created by archiving change chart-groupby-user-names. Update Purpose after archive.

## Requirements

### Requirement: A grouped chart can draw user ids as display names

With `dataSource.groupBy.users: true` CnChartWidget SHALL draw each group key as the display name of the Nextcloud
user with that id. A key that does not resolve SHALL keep its key, and the empty group its dash. The raw keys SHALL stay
what a drilldown or selection carries. Without the option no key SHALL be resolved.

#### Scenario: a team lead's workload chart

- **GIVEN** `groupBy: { field: 'assignee', users: true }` and groups `yusuf.demir` 9, `iris.brouwer` 6
- **THEN** the bar list reads "Yusuf Demir" 9 and "Iris Brouwer" 6
- **AND** a click still carries `yusuf.demir`

#### Scenario: an account that is gone

- **GIVEN** a group key `gone.user` that no user has
- **THEN** its row reads `gone.user`
