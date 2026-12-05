# Aggregation reads asked together go out as one request

## Why

A manifest dashboard asks OpenRegister one aggregation per stat tile and chart
(`/value`, `/grouped`, `/timeseries`). Each is its own request into the same
php-fpm pool, so an integriq Dashboard sends 16 and waits on the slowest of a
server staircase (performance handoff, live-integriq-1, 30 Nov 2026).
OpenRegister now answers several reads in one `POST
/api/objects/aggregations/batch` (openregister#11486) and advertises it as
`openregister.platform.aggregationBatch`.

## What changes

- `utils/batchedAggregation.js`: `getAggregation(axios, url, {kind, register,
  schema}, params)` collects the reads asked in the same task; two or more go
  out as one batch, each with the query string its GET would send. A lone
  read, a read with a list parameter, a read not answered 2xx, a failed batch,
  and every read on an OpenRegister without the capability go out as their own
  GET, as before.
- `CnChartWidget` (timeseries and both grouped reads), `CnStatWidget`,
  `CnStatsBlockWidget`, `CnWorkspaceFilterWidget` and `fetchAggregate`
  (`fetchAggregateValue`, `fetchGroupedCounts`) read through it.
