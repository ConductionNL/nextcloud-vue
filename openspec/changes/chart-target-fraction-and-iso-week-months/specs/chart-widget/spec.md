## ADDED Requirements

### Requirement: A bucketed chart shows a value as a fraction of a target

A chart whose `dataSource.bucket` sets `fractionOf` SHALL show each bucket's value divided by the target, as a percentage of the target (the value divided by the target, times 100, rounded to one decimal), for use with `valueFormat: 'percent'`. A target of 0 or less SHALL leave the values as they are.

#### Scenario: WBSO hours per month against the target
- **GIVEN** WBSO-tagged hours with an ISO week and a yearly target
- **WHEN** the row renders
- **THEN** each month shows its hours as a fraction of the target, bucketed from the ISO week

### Requirement: A bucket can read its month from an ISO week

A chart whose `dataSource.bucket.fieldFormat` is `isoWeek` SHALL place a row whose `field` holds an ISO week (`2026-W07`) in the month of that week's Thursday, so a week lands in exactly one month.

#### Scenario: A week that spans two months
- **GIVEN** hours booked in week `2026-W09` (Monday 23 February to Sunday 1 March 2026)
- **WHEN** the chart buckets them by month
- **THEN** the hours fall in February, the month of the week's Thursday (26 February)
