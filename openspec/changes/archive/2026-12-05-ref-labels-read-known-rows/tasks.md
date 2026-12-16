# Tasks: ref-labels-read-known-rows

### Task 1: A reference lookup reads rows the store already fetched
- **spec_ref**: `openspec/changes/ref-labels-read-known-rows/specs/store/spec.md#requirement-a-reference-lookup-reads-rows-the-store-already-fetched`
- **files**: `src/store/useObjectStore.js`, `src/composables/useRefLabels.js`
- [x] Implement: `rememberRows`, `knownRow`, `forgetKnownRows`; `fetchCollectionForOptions` remembers whole rows; writes forget; `useRefLabels` reads `knownRow`
- [x] Test: `tests/store/useObjectStoreKnownRows.spec.js`, `tests/composables/useRefLabels.spec.js`
- [x] Implement: `fetchCollectionForOptions` announces a whole-row read while it runs; `knownRowsSettled()`; a `useRefLabels` miss waits for it and looks again
- [x] Test: `knownRowsSettled` in `tests/store/useObjectStoreKnownRows.spec.js`, the wait in `tests/composables/useRefLabels.spec.js`
