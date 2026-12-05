# Tasks: options-and-schema-reads-shared

### Task 1: The same options list asked twice at once is read once
- **spec_ref**: `openspec/changes/options-and-schema-reads-shared/specs/object-store/spec.md#requirement-the-same-options-list-asked-twice-at-once-is-read-once`
- **files**: `src/store/useObjectStore.js`
- [x] Implement: `fetchCollectionForOptions` sharing, `_readCollectionForOptions`
- [x] Test: `tests/store/useObjectStoreSharedReads.spec.js`

### Task 2: A schema read outside the store is shared with it
- **spec_ref**: `openspec/changes/options-and-schema-reads-shared/specs/object-store/spec.md#requirement-a-schema-read-outside-the-store-is-shared-with-it`
- **files**: `src/store/useObjectStore.js`, `src/components/CnObjectListWidget/CnObjectListWidget.vue`
- [x] Implement: `readSchemaShared`, CnObjectListWidget `fetchSchema`
- [x] Test: `tests/store/useObjectStoreSharedReads.spec.js`, `tests/components/CnObjectListWidget*`
