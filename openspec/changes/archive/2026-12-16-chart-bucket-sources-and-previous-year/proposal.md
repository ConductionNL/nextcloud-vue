# A time-bucket chart can read more sources and last year

## Why

The commercial dashboard (board conduction/LpCommercial, "Omzet per maand" and
"Prognose per maand") draws two series from two register queries in one stacked
chart (invoiced, and paid as part of it), plus a line for the previous year. A
`dataSource.bucket` chart reads one query and draws one series.

## What changes

- `bucket.sources` adds a series per further register query over the same
  interval and window. Each entry may set its own register, schema, filter, field,
  metric and metric field; what it leaves out comes from the first source. Its
  values are read on the first source's buckets (a missing bucket is 0), so with
  `options.chart.stacked` the registers stack. `bucket.name` names the first series.
- `bucket.compare: 'previous-year'` adds the same query a year earlier as a dashed
  "Previous year" line on this year's buckets. If last year cannot be read, the
  chart still shows this year.

Generic: any two registers over time, and any year-on-year view. Without either
option the chart fires one request and draws one series, as before.
