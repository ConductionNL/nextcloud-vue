# A chart shows a value as a fraction of a target, and months from ISO weeks

## Why

The commercial board (conduction/LpCommercial) has a WBSO row: the hours booked against the WBSO target, per month, next to revenue. Launchpad's `commercieel` template cannot place it (launchpad `openspec/changes/commercial-dashboard-template/proposal.md`, "Gaps"). Hours carry an ISO week (`weekISO`, for example `2026-W07`), not a date, and the target is a yearly number.

Three things are missing from the chart widget:

- Several registers in one row: `bucket.sources` already draws a series per further register query over the same interval and window (docs/components/cn-chart-widget.md), so this part needs no new option. The row uses it for the hours and the revenue.
- A value as a fraction of a target.
- A month bucket from a field that holds an ISO week.

## What changes

- `bucket.fractionOf: { target: number }` (or `{ field, metric }` for a target read from a register) turns each bucket's value into its share of the target (0 to 1, shown as a percentage). A target of 0 or less leaves the value as it is.
- `bucket.field` may name an ISO-week field: with `bucket.fieldFormat: 'isoWeek'` a week `2026-W07` falls in the month of its Thursday, as ISO 8601 defines the year of a week, so a week never splits over two months.
- The `commercieel` template uses both for the WBSO row (a second PR in launchpad, base `main`).

## Impact

`CnChartWidget` time-bucket path, its manifest schema and `docs/components/cn-chart-widget.md`. New options only; existing manifests keep working. No schema change in any app.
