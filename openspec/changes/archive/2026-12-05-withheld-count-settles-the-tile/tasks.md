# Tasks: withheld-count-settles-the-tile

### Task 1: A count the batch withholds is not asked again
- **spec_ref**: `openspec/changes/withheld-count-settles-the-tile/specs/stat-widget/spec.md#requirement-a-count-the-batch-withholds-is-not-asked-again`
- **files**: `src/utils/batchedListCount.js`
- [x] Implement: `batchedListCount()` rejects a `count: null` result; `sharedListTotal()` passes the rejection on without a list read
- [x] Test: `tests/utils/batchedListCount.spec.js`, `tests/components/CnStatWidgetCountsBatched.spec.js`
- [x] Measure: launchpad Today (pieter, zuiddrecht-boards without dossiq), sandbox reference stack, before/after in the PR
