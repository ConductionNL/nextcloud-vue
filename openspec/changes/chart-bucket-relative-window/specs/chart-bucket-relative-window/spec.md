## ADDED Requirements

### Requirement: A time-bucket chart can show a relative window

A `dataSource.bucket` chart with `bucket.relativeRange` MUST request the window that
starts at the first instant of the period `offset` periods from the current one and
ends at the last millisecond of the period `count` periods later, in UTC, and MUST
ignore the dashboard date range and `bucket.staticRange`. The window MUST be the same
on every day of the current period. A `relativeRange` that is not usable (unknown unit,
`count` below 1, non-integer offset) MUST be ignored, so the chip, `staticRange` and
the 12-month lookback apply as before.

#### Scenario: A chart over the next six months

- **GIVEN** a monthly bucket chart with `relativeRange: { unit: "month", count: 6 }` on a dashboard whose date chip is "last 7 days"
- **WHEN** the dashboard opens on any day of December 2026
- **THEN** the chart requests 2026-12-01T00:00:00.000Z to 2027-05-31T23:59:59.999Z, and the chip does not change it

#### Scenario: The window moves with the calendar

- **GIVEN** the same chart
- **WHEN** the dashboard opens on 1 January 2027
- **THEN** the chart requests 2027-01-01T00:00:00.000Z to 2027-06-30T23:59:59.999Z
