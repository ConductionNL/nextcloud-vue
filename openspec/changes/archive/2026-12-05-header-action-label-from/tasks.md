# Tasks: header-action-label-from

### Task 1: A header action can take its label from the record
- **spec_ref**: `openspec/changes/header-action-label-from/specs/detail-page/spec.md#requirement-a-header-action-can-take-its-label-from-the-record`
- **files**: `src/components/CnDetailPage/CnDetailPage.vue`, `src/schemas/app-manifest-v2.schema.json`, `docs/components/cn-detail-page.md`
- [x] Implement: `withLabelsFrom()` over the header actions, `labelFrom` in `$defs/headerAction`
- [x] Test: `tests/components/CnDetailPageQuickActionsFrom.spec.js` (label from a language map, fallback, schema accepts it)
