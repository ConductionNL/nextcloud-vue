# chart-bucket-sources-and-previous-year Specification

## Purpose

TBD - created by archiving change chart-bucket-sources-and-previous-year. Update Purpose after archive.

## Requirements

### Requirement: A time-bucket chart can read more register sources

A `dataSource.bucket` chart with `bucket.sources` MUST read each further source over
the same interval and window, and MUST draw it as its own series on the first
source's buckets. A `dataSource.bucket` chart without `bucket.sources` MUST fire one
request and draw one series, as before.

#### Scenario: Invoiced and paid in one stacked chart

- **GIVEN** a monthly bucket chart on invoices with `sources` [{ name: "Betaald", schema: "Payment", field: "paymentDate", metricField: "amount" }]
- **WHEN** invoices answer January to March and payments answer March and January
- **THEN** the chart draws the invoices, and "Betaald" with January, 0 for February and March, in that order

### Requirement: A time-bucket chart can show last year

A `dataSource.bucket` chart with `bucket.compare: 'previous-year'` MUST read the
same query a year earlier and MUST draw it as a dashed line named "Previous year"
on this year's buckets. When last year cannot be read, it MUST still draw this year.

#### Scenario: This year against last year

- **GIVEN** a monthly bucket chart from 2026-01-01 to 2026-03-31 with `compare: 'previous-year'`
- **WHEN** it is drawn
- **THEN** a second request reads 2025-01-01 to 2025-03-31, and its January and March sit on this year's January and March as a dashed line, with a gap in February
