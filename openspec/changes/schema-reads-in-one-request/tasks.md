# Tasks

- [x] 1.1 `src/utils/batchedSchemaReads.js`: `schemaReadBatchServed` (capability, read once), `batchedSchemaRead` (same-task collector, grouped by headers without the request token, at least two per group, one POST per group, answers in order, undefined for anything the caller must send as its GET).
- [x] 1.2 `useObjectStore._readSchema()` asks `batchedSchemaRead` first: 2xx is the schema, a 404 without a schema fallback is the GET's 404 (missing-schema diagnostic once), else the GET as before.
- [x] 2.1 `tests/utils/batchedSchemaReads.spec.js`: one POST per task with each read's schema and register, alone as GET, capability off, batched 404 as the answer, failed batch and non-final answers as GETs, header groups apart, no schema; tests/store and tests/utils stay green.
- [ ] 2.2 Live on the sandbox reference stack with openregister#12445: a board's requests and totals before and after (in the PR body).
