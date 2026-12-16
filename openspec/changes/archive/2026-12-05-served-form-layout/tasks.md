# Tasks: served-form-layout

### Task 1: A form takes a layout served for a chosen value
- **spec_ref**: `openspec/changes/served-form-layout/specs/form-dialog/spec.md#requirement-a-form-takes-a-layout-served-for-a-chosen-value`
- **files**: `src/components/CnFormDialog/CnFormDialog.vue`, `src/components/CnActionButtons/CnActionButtons.vue`, `src/schemas/app-manifest-v2.schema.json`, `docs/components/cn-form-dialog.md`, `docs/components/cn-action-buttons.md`
- [x] Implement: `layoutFrom` prop, `effectiveFieldOverrides`, `loadServedLayout` with a token against stale answers; CnActionButtons passes an action's `layoutFrom`; manifest schema declares it
- [x] Test: `tests/components/CnFormDialogLayoutFrom.spec.js`
