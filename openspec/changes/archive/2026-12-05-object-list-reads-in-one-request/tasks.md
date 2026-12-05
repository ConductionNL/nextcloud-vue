# Tasks

- [x] 1.1 `src/utils/batchedObjectReads.js`: `listReadOf` (plain list GET of `/apps/openregister/api[/v1]/objects/{register}/{schema}`, no own headers, no abort signal, JSON), `batchedObjectRead` (same-task collector, identical reads once, at least two), `batchingAdapter` (answer from the batch, else the client's own adapter), `applyOpenRegisterReadBatching` (interceptor, idempotent).
- [x] 1.1a Reads are grouped by the parameters OpenRegister reads below the list action (`REQUEST_READ_PARAMS`, `_lang` above all); each group is one batch request carrying those values in its URL (`carriedQueryOf`), so list widgets, which always send `_lang`, batch too (openregister#11491 batches a read whose such parameters equal the batch request's own).
- [x] 1.2 `registerTranslations()` calls `applyOpenRegisterListReadBatching()` after the API-versioning interceptor.
- [x] 2.1 `tests/utils/batchedObjectReads.spec.js`: one POST per task with each GET's query string (arrays, operators), identical reads once, alone, capability off, non-2xx and refused reads as their own GET, failed batch, own headers, writes, non-list paths, abort signal, header passing.
- [x] 2.2 Live on the sandbox reference stack: a dashboard's requests and last API answer before and after, rendered text identical (in the PR body).
