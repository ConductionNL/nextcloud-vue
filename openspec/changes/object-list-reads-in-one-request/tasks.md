# Tasks

- [x] 1.1 `src/utils/batchedObjectReads.js`: `listReadOf` (plain list GET of `/apps/openregister/api[/v1]/objects/{register}/{schema}`, no own headers, no abort signal, JSON), `batchedObjectRead` (same-task collector, identical reads once, at least two), `batchingAdapter` (answer from the batch, else the client's own adapter), `applyOpenRegisterReadBatching` (interceptor, idempotent).
- [x] 1.2 `registerTranslations()` calls `applyOpenRegisterListReadBatching()` after the API-versioning interceptor.
- [x] 2.1 `tests/utils/batchedObjectReads.spec.js`: one POST per task with each GET's query string (arrays, operators), identical reads once, alone, capability off, non-2xx and refused reads as their own GET, failed batch, own headers, writes, non-list paths, abort signal, header passing.
- [ ] 2.2 Live on the sandbox reference stack: a dashboard's requests and last API answer before and after, rendered text identical (in the PR body).
