# Tasks: next-step-checklist-tokens

### Task 1: A what-now checklist item can name record fields and counts
- **spec_ref**: `openspec/changes/next-step-checklist-tokens/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-checklist-item-can-name-record-fields-and-counts`
- **files**: `src/utils/detailActionModel.js`, `src/components/CnDetailPage/CnDetailPage.vue`, `src/components/CnNextStepCard/CnNextStepWidget.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: label and hint as templates with candidates, filled by the page and the widget; an unfilled item left out; `plural` token format (`src/utils/fillTemplate.js`)
- [x] Test: `tests/components/CnNextStepChecklistTokens.spec.js`

### Task 2: A what-now stage can read its counts from an endpoint
- **spec_ref**: `openspec/changes/next-step-checklist-tokens/specs/next-step-checklist-tokens/spec.md#requirement-a-what-now-stage-can-read-its-counts-from-an-endpoint`
- **files**: `src/utils/detailActionModel.js` (`nextStepSourceOf`), `src/components/CnDetailPage/CnDetailPage.vue`, `src/components/CnNextStepCard/CnNextStepWidget.vue`, `src/schemas/app-manifest-v2.schema.json`, `docs/components/cn-next-step-card.md`
- [x] Implement: stage or card `source`, answer under `@source`, read again per record, stage and save; schema 2.220.0
- [x] Test: `tests/components/CnNextStepChecklistTokens.spec.js`
