# Tasks: fk-resolve-batched-per-tick

- [x] 0. Proposal agreed (CLAUDE.md rule 4): coordinator decision 2026-12-21T00:14Z (delegated by Ruben): collector in `src/utils/batchedRefReads.js` with its own jest spec; no axios routing now; whole rows.
- [x] 1. Per-tick collector for fkResolve misses: one `_ids` read per (store, type) for two or more distinct ids, `fetchObject` for one, fallback `fetchObject` for ids the batch does not return; returned rows written to the object cache.
  - jest: 20 cells, 20 distinct ids -> 1 request; 1 id -> fetchObject; an id missing from the batch -> its own fetchObject; batch failure -> every cell falls back.
- [x] 2. `CnFkResolveCell.resolveAll` uses the collector; no prop, event or slot change; `docs/components/cn-cell-renderer.md` (the fkResolve built-in) notes the batching.
- [ ] 3. Seed >= 10 distinct courses and cohorts; measure learniq Enrolments requests and total before/after on the reference stack (A B A B).
