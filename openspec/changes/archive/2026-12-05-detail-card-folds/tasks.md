# Tasks: detail-card-folds

### Task 1: A detail card folds to its header
- **spec_ref**: `openspec/changes/detail-card-folds/specs/detail-page/spec.md#requirement-a-detail-card-can-fold-to-its-header`
- **files**: `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `docs/components/cn-detail-page.md`
- [x] Implement: CnDetailWidgetHost passes `collapsible` and `collapsed` from the widget definition to every card it draws in `chrome: "card"`, keeps the fold for the visit, and ignores both keys in `chrome: "bare"`
- [x] Test: `tests/components/CnDetailWidgetHostCardFolds.spec.js`
