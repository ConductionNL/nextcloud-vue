# Schema reads in one request

## What was wrong

The object store reads a type's schema before it reads the type's objects
(`GET /api/schemas/{schema}?register={register}`), so a board with several
list widgets asks one schema per widget in the same task, each its own request
paying Nextcloud's bootstrap in the same php-fpm pool. On the sandbox
reference stack a page's API phase is server-CPU bound: three schema GETs cost
~150 ms of server CPU together, the same three in one batch ~68 ms
(performance handoff, perf-K1 4-5 Dec 2026, perf-K2 5 Dec 2026).

## What changes

- `src/utils/batchedSchemaReads.js`: schema reads asked in the same task are
  collected; when two or more share the same headers (request token aside)
  and OpenRegister advertises `openregister.platform.schemaReadBatch`, they go
  out as one `POST /api/schemas/reads` (openregister#12461).
- `useObjectStore._readSchema()` asks the batch first. A 2xx answer is the
  schema; a 404 is the GET's answer when the type has no schema fallback (the
  same missing-schema diagnostic); anything else (alone, capability off, a
  failed or malformed batch, another status, a type with a fallback) goes out
  as its own GET, exactly as before.

## Out of scope

- The server side (openregister `POST /api/schemas/reads`, its own change).
- Schema reads outside the object store (`schemaApi.js`, the search plugin).
