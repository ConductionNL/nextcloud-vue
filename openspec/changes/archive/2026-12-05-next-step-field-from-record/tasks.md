# Tasks: next-step-field-from-record

### Task 1: The record names its stage field
- **spec_ref**: `openspec/changes/next-step-field-from-record/specs/detail-page/spec.md#requirement-the-record-may-name-the-field-its-stages-are-keyed-on`
- **files**: `src/components/CnDetailPage/CnDetailPage.vue`, `docs/components/cn-detail-page.md`
- [x] Implement: `effectiveNextStep` takes `field` from an object with `stages`
- [x] Test: `tests/components/CnDetailPageNextStepFrom.spec.js` (keyed on the named field; a bare map keeps the declared field; no record stages keeps the declared field)
