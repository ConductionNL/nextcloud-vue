# Design

- The flag lives in `dataSource.groupBy` because it is a property of the read: `groupByKey` already serialises the groupBy, so a changed flag refetches, and hosts that pass `dataSource` through (CnDashboardPage, launchpad ChartHost) need no new pass-through key.
- The second read reuses `/grouped` with the same `groupBy` field, `metric: count`, no sort or limit, and the source filter plus `flag.filter` (tokens such as `@today` resolved the same way). It runs in parallel with the main read; its groups are matched to the rows by raw key, so `limit`, sorting, `users` and `labels` keep working.
- Only `bar-list` reads the flag; other chart types ignore it.
- Colours are theme variables with overrides; default tone `error` follows the board (an overdue row is red).
