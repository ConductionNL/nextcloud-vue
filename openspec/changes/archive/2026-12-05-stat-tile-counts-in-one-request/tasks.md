# Tasks: stat-tile-counts-in-one-request

### Task 1: Stat tile counts that load together go out as one request
- **spec_ref**: `openspec/changes/stat-tile-counts-in-one-request/specs/stat-widget/spec.md#requirement-stat-tile-counts-that-load-together-go-out-as-one-request`
- **files**: `src/utils/batchedListCount.js`, `src/components/CnStatWidget/CnStatWidget.vue`
- [x] Implement: `batchedListCount()` and `isBatchableFilter()`; CnStatWidget `fetchAggregate` asks it first for a count
- [x] Test: `tests/utils/batchedListCount.spec.js`, `tests/components/CnStatWidgetCountsBatched.spec.js`
