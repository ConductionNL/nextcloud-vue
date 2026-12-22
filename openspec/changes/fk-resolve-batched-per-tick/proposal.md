# Proposal: fk-resolve-batched-per-tick

Status: AGREED and BUILT (tasks 0-2). Open questions decided 2026-12-21T00:14Z by the coordinator (delegated by Ruben): (1) the collector lives in `src/utils/batchedRefReads.js` with its own jest spec; (2) no axios routing now, only the fkResolve misses are batched; if the A/B still shows the third wave over floor+150 ms, routing the label reads through axios is its own OpenSpec change; (3) whole rows, so they go into the object cache. Task 3 (seeded A/B) is still open.

## Why

`CnFkResolveCell` reads each referenced object it does not hold with its own `store.fetchObject` (`GET objects/{register}/{schema}/{id}`). The store already shares an in-flight read per id, so a column of 50 rows pointing at one client costs one request, but a column pointing at 20 different courses costs 20 GETs, and a page with two such columns (course, cohort) costs up to 40, all in one burst after the list read.

Measured on the sandbox reference stack (NC 35, OR 2.2.0-dev.20261220211845, learniq feature/performance c3ad71ff6, ci-seed full): learniq's Enrolments index is the one learniq page still over floor+150 ms in both rounds. Its waterfall is schema read, list read, then a third wave at ~508 ms of `GET course/<id>`, `GET cohort/<id>` and the batched `POST objects/reads`. The ci-seed holds only 2 distinct ids, so the third wave is 2 GETs there; real data has up to 2 x 20 per page.

Each cell holds one row's id, so batching per cell gains nothing. The batch has to collect across cells.

## What changes

- A module-level collector in `CnFkResolveCell` (or a small util beside it): a cell that misses the store cache registers `(store, type, id)` instead of calling `fetchObject` at once. After the current tick the collector sends, per store and type:
  - one `store.fetchCollectionForOptions(type, { _ids: '<id,id,...>', _limit: n })` when two or more distinct ids are wanted (the pattern of `CnChartWidget.readAggregateRefsBatched`, change `ref-labels-batched-per-tick` task 3);
  - the plain `store.fetchObject(type, id)` when one id is wanted (keeps its in-flight dedup and cache write).
- Every cell waiting on an id gets the row the batch returned. An id the batch does not return (failed read, deleted or hidden object) falls back to its own `fetchObject`, so a cell resolves exactly as today or shows its raw id.
- Rows the batch returns are written to the store's object cache for that type, so a later cell or detail page hits the cache as a `fetchObject` result would.
- `matchField` lookups, `labelTemplate`, `labelPath`, `secondaryTemplate` and the slot contract are unchanged. No prop, event or slot changes.

## Expected effect

N distinct misses per (register, schema) per tick: N GETs -> 1 GET. Enrolments with 20 courses and 20 cohorts: 40 -> 2 requests in the third wave.

It does NOT remove the third wave: `fetchCollectionForOptions` goes out through `fetch()`, not `@nextcloud/axios`, so it does not join the `POST objects/reads` batch of `batchedObjectReads`. Routing it through axios so the label reads join the list batch would remove the wave; that is a store-wide change and is left as an open question below.

## Open questions

1. Is a module-level collector acceptable in a component file, or should it live in `src/utils/` (e.g. `batchedRefReads.js`) with its own jest spec?
2. Should `fetchCollectionForOptions` (or this collector only) send through the app's axios client so the reads join `POST objects/reads`? That would cut the wave itself, but changes how every options read is sent.
3. `_ids` reads return the schema's default fields; the cell only needs its label and secondary fields. Ask `_fields` (smaller rows, but then the rows must not be written to the object cache), or whole rows (cacheable)? This proposal picks whole rows.

## Proof plan

The ci-seed cannot show a gain (2 distinct ids). Seed at least 10 distinct courses and cohorts on learniq Enrolments, then measure requests and total time before and after on the reference stack (A B A B, survey.js 5 warm), and count requests with Playwright.

## Rollback

Revert the commit: each cell reads on its own again.
