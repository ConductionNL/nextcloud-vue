# chart-bucket-data-source Delta

## ADDED Requirements

### Requirement: A bucketed chart can show a window relative to today

A `CnChartWidget` whose `dataSource.bucket` declares `relativeWindow: { unit, count, offset? }` SHALL query the window of
`count` whole units (`day`, `week` with weeks starting on Monday, `month` or `year`) that starts at the unit holding
today, moved by `offset` units (default 0). `from` SHALL be the first instant of that window and `to` its last
millisecond, both on the units' calendar dates as UTC instants. The window SHALL NOT follow the injected
`cnDashboardDateRange`, and a change of that range SHALL NOT refetch the chart. A window with an unknown unit, a `count`
below 1 or a non-integer `count` or `offset` SHALL be ignored.

#### Scenario: A chart over the next six months

- **GIVEN** a bucketed chart with `relativeWindow: { unit: 'month', count: 6 }`
- **WHEN** the dashboard opens on 27 December 2026 with the date chip on "last 7 days"
- **THEN** the chart queries from 1 December 2026 to the end of 31 May 2027
- **AND** changing the date chip does not change or refetch it

#### Scenario: Any day of the month gives the same window

- **WHEN** the dashboard opens on 1 December or on 31 December 2026
- **THEN** both query the same six months

#### Scenario: A malformed window falls back to the chip

- **GIVEN** `relativeWindow: { unit: 'fortnight', count: 2 }`
- **WHEN** the chart loads under a date chip
- **THEN** it queries the chip's range
