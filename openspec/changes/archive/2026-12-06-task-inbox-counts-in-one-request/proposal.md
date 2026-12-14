# Proposal: task-inbox-counts-in-one-request

## Why

dossiq Tasks (perf lane, 29 Nov 2026): the page's quick-filter bar over the `tasks` source asks one count per tab, each
a `GET /apps/openregister/api/flow-tasks?...&limit=1`. OpenRegister answers each by reading a page of rows, their
subjects (the object service) and their verbs, to return one integer: ~94 ms alone, and six of them at once take
260-290 ms of wall time on the reference stack's two php-fpm cores. openregister#11481 adds
`POST /api/flow-tasks/counts`, which answers a list of inbox queries with their totals from the inbox's own criteria
for the session user, without reading rows (71-95 ms for the six).

## What changes

`batchedTaskCount(params)` collects every inbox count asked in the same task and, when there are two or more, sends
them as ONE `POST /api/flow-tasks/counts` (each query in the inbox read's parameters, `limit` and `offset` dropped,
identical queries asked once). The task inbox store's new `countFor(config)` asks it first; the `tasks` source's
`count` uses `countFor`. A count that is alone, an entry the endpoint could not count, and every count of a failed
batch (an OpenRegister without the route included) are read as before: the `total` of a one-row inbox read.
