# Tasks: detail-ref-label-from-row

### Task 1: A label lookup reuses a whole-row read in flight
- **spec_ref**: `openspec/changes/detail-ref-label-from-row/specs/object-store/spec.md#requirement-a-label-lookup-reuses-a-whole-row-read-in-flight`
- **files**: `src/store/useObjectStore.js`, `src/utils/detailWidgetVisibility.js`, `src/components/CnDetailPage/CnDetailPage.vue`
- [x] Implement: `trackWholeRowRead`, `fetchVisibilityRows(..., track)`, `refreshVisibilityRows`
- [x] Test: `tests/store/useObjectStoreTrackWholeRowRead.spec.js`
