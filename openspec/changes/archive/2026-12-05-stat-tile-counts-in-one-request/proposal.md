# Proposal: stat-tile-counts-in-one-request

## Why

dossiq My work (perf lane, 29 Nov 2026): the page fires 28 API requests into php-fpm at once. Its count tiles each
send their own `GET /api/objects/aggregations/{register}/{schema}/value?metric=count`, and each answer waits behind the
others (66-80 ms alone, 150-340 ms under the page's parallel load). OpenRegister already counts many filters in one
request (`POST /api/objects/counts`), which menu counts, row aggregates and list counts use.

## What changes

`batchedListCount(register, schema, filter)` collects every count asked in the same task and, when there are two or
more, sends them as ONE `POST /api/objects/counts` (each filter in the list request's form, identical filters asked
once). CnStatWidget asks it first for every `count` it reads (the tile's value, its caption source, ratio parts),
after its `@me` / `@today` / `@object` / `@workspace` / `@config` tokens are resolved. A count that is alone, a count
the endpoint withholds, a filter with an unresolved token, and every count of a failed batch are read as before
(aggregation `/value`, or the list endpoint's total).

The batch endpoint counts with the list endpoint's search, so a batched tile shows the list's total for its filter.
For boolean filters that is also the correct figure on MySQL/MariaDB, where the aggregation endpoint answered 0 until
openregister#11447.
