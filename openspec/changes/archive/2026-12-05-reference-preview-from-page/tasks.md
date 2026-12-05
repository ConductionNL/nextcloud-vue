# Tasks: reference-preview-from-page

### Task 1: A page can turn on reference previews
- **spec_ref**: `openspec/changes/reference-preview-from-page/specs/reference-preview-from-page/spec.md#requirement-a-page-can-turn-on-reference-previews`
- **files**: `src/components/CnPageRenderer/CnPageRenderer.vue`, `src/components/CnRecordListWidget/CnRecordListWidget.vue`, `docs/components/cn-reference-preview.md`
- [x] Implement: `cnReferencePreview` provide; record-list row titles as previews; load and open
- [x] Test: `tests/components/CnReferencePreviewFromPage.spec.js`

### Task 2: An object list row shows its record's summary
- **spec_ref**: `openspec/changes/reference-preview-from-page/specs/reference-preview-from-page/spec.md#requirement-an-object-list-row-shows-its-records-summary`
- **files**: `src/components/CnObjectListWidget/CnObjectListWidget.vue`, `src/components/CnReferencePreview/fetchObjectRecord.js`
- [x] Implement: the first column's cell as a preview of the row's record; one loader shared with the record list
- [x] Test: `tests/components/CnReferencePreviewFromPage.spec.js`
