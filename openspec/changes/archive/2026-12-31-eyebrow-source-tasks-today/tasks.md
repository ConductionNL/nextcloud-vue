# Tasks: eyebrow-source-tasks-today

### Task 1: Token support in `eyebrow` (reuse the `headerMetaSource` answer)
- **spec_ref**: `openspec/changes/eyebrow-source-tasks-today/specs/page-header/spec.md#requirement-the-eyebrow-can-name-a-value-an-endpoint-answers`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `src/schemas/app-manifest-v2.schema.json`
- [x] Implement
- [x] Test: `tests/components/CnIndexPageEyebrowSource.spec.js`

### Task 2: `dueWithin` filter on the tasks card
- **spec_ref**: `openspec/changes/eyebrow-source-tasks-today/specs/cn-tasks-entity-source/spec.md#requirement-the-tasks-card-can-show-only-todays-tasks`
- **files**: `src/components/CnTasksWidget/CnTasksWidget.vue`, `docs/components/cn-tasks-widget.md`
- [x] Implement
- [x] Test: `tests/components/CnTasksWidgetToday.spec.js`

### Task 3: `emptyTitle` on the tasks card
- **spec_ref**: `openspec/changes/eyebrow-source-tasks-today/specs/cn-tasks-entity-source/spec.md#requirement-the-empty-tasks-card-can-carry-a-title`
- **files**: `src/components/CnTasksWidget/CnTasksWidget.vue`, `docs/components/cn-tasks-widget.md`
- [x] Implement
- [x] Test: `tests/components/CnTasksWidgetToday.spec.js`

### Task 4: Adopt in dossiq's `src/manifest.d/90-my-cases.json`
- [ ] Follow-up in ConductionNL/dossiq#10350 once this is released (tracked there)
