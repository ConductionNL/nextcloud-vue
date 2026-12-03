# Tasks: transition-header-action

### Task 1: A header action moves the record
- **spec_ref**: `openspec/changes/transition-header-action/specs/transition-header-action/spec.md#requirement-a-header-action-can-move-the-record-through-its-lifecycle`
- **files**: `src/composables/useLifecycleTransitions.js`, `src/components/CnActionButtons/CnActionButtons.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `pickTransitionMove`, type `transition` in CnActionButtons
- [x] Test: `tests/composables/pickTransitionMove.spec.js`, `tests/components/CnActionButtonsTransition.spec.js`

### Task 2: A reason before the move
- **spec_ref**: `openspec/changes/transition-header-action/specs/transition-header-action/spec.md#requirement-a-transition-action-can-ask-for-a-reason`
- **files**: `src/composables/useLifecycleTransitions.js`, `src/components/CnActionButtons/CnActionButtons.vue`
- [x] Implement: `transitionActionInputs`, the input dialog
- [x] Test: `tests/components/CnActionButtonsTransition.spec.js`

### Task 3: A record declares its transition actions
- **spec_ref**: `openspec/changes/transition-header-action/specs/transition-header-action/spec.md#requirement-a-record-can-declare-its-transition-actions`
- **files**: `src/components/CnDetailPage/CnDetailPage.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement: `transitionActionsFrom`
- [x] Test: `tests/components/CnDetailPageTransitionActionsFrom.spec.js`

### Task 4: Docs
- [x] `docs/components/cn-action-buttons.md`, `docs/components/cn-detail-page.md`

### Task 5: A greyed header button says why
- **spec_ref**: `openspec/changes/transition-header-action/specs/transition-header-action/spec.md#requirement-a-header-action-can-move-the-record-through-its-lifecycle`
- **files**: `src/components/CnDetailPage/CnDetailPage.vue`
- Found in dossiq's live pass of case-type-transition-actions (30 Nov 2026): a blocked transition drawn as a quick or primary button was greyed out without the guard's sentence; only the Actions menu showed it.
- [x] Implement: the quick and primary buttons take the entry's `disabledReason` as their `title` while disabled (`primaryActionDisabledReason`)
- [x] Test: `tests/components/CnDetailPageActionModel.spec.js` "CnDetailPage greyed header buttons say why"
