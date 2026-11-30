# Tasks: step-progress

### Task 1: The step model
- **spec_ref**: `openspec/changes/step-progress/specs/step-progress/spec.md#requirement-a-step-has-one-of-four-states`
- **files**: `src/utils/stepProgress.js`, `src/components/CnStagesWidget/stagesModel.js`
- [x] Implement: stepStates, stepSummary, stepRowFacts, deadlinePassed; missedField/deadlineField in normalizeStages
- [x] Test: `tests/utils/stepProgress.spec.js`

### Task 2: The step progress cell
- **spec_ref**: `openspec/changes/step-progress/specs/step-progress/spec.md#requirement-a-list-column-can-show-the-step-progress`
- **files**: `src/components/CnStepProgress/CnStepProgress.vue`, `src/components/CnCellRenderer/CnCellRenderer.vue`
- [x] Implement: CnStepProgress, `widget: "steps"`, shared requests, sentence, label modes
- [x] Test: `tests/components/CnStepProgress.spec.js`

### Task 3: The header chip
- **spec_ref**: `openspec/changes/step-progress/specs/step-progress/spec.md#requirement-a-header-chip-can-show-the-step-progress`
- **files**: `src/components/CnDetailPage/CnDetailHeaderChips.vue`, `src/components/CnDetailPage/CnDetailPage.vue`, `src/utils/headerFieldChips.js`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `format: "steps"`, chip `visibleWhen`, schema
- [x] Test: `tests/components/CnStepProgress.spec.js`, `tests/components/CnDetailHeaderChips.spec.js`

### Task 4: Missed stages
- **spec_ref**: `openspec/changes/step-progress/specs/step-progress/spec.md#requirement-the-stages-widget-shows-a-missed-step`
- **files**: `src/components/CnStagesWidget/CnStagesWidget.vue`, `src/components/CnTimelineStages/CnTimelineStages.vue`, `src/css/timeline-stages.css`
- [x] Implement: missed state in bars, dots and list, with the word "Missed"
- [x] Test: `tests/components/CnStagesWidgetMissed.spec.js`

### Task 5: Docs and strings
- [x] `docs/components/cn-step-progress.md`, sections in cn-cell-renderer, cn-stages-widget, cn-timeline-stages
- [x] l10n en and nl
