# Tasks

- [x] 1.1 `utils/batchedAggregation.js` (`aggregationBatchServed`, `aggregationQueryString`, `batchedAggregation`, `getAggregation`).
- [x] 1.2 The aggregation reads of `CnChartWidget`, `CnStatWidget`, `CnStatsBlockWidget`, `CnWorkspaceFilterWidget` and `fetchAggregate` go through `getAggregation`.
- [x] 2.1 Unit tests: `tests/utils/batchedAggregation.spec.js`.
- [x] 2.2 Live on the sandbox reference stack: an integriq Dashboard's request count and timing before and after (with openregister#11486), in the PR body.
  - 6 Dec 2026 (integriq-3), live NC 34.0.6 + PostgreSQL 16 on php -S (not the nginx/php-fpm reference stack, so the timings are relative only), OpenRegister main cfbc9056 (has #11486, capability `aggregationBatch: true`), integriq development 001b0a54, Dashboard at 1440x900, 4 warm loads each. Before (integriq's lock, nextcloud-vue 2.37.0, no batching): 16 aggregation GETs (9 `/value`, the rest `/timeseries`), last one sent at +1.70 s, network idle after 3.46-3.74 s. After (same build on 2.312.0-dev.23): 0 aggregation GETs; the 3 charts send 1 `POST /api/v1/objects/aggregations/batch` with 6 reads, the stat tiles 1 `POST /api/v1/objects/counts`; last at +1.42-1.49 s, network idle after 2.36-2.51 s. Every tile and chart drew (screenshot checked).
