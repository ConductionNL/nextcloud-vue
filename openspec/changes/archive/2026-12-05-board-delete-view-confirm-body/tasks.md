# Tasks: board-delete-view-confirm-body

### Task 1: The delete-view confirm says what stays in the app's words
- **spec_ref**: `openspec/changes/board-delete-view-confirm-body/specs/board-delete-view-confirm-body/spec.md#requirement-the-delete-view-confirm-says-what-stays-in-the-apps-words`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `l10n/en.json`, `l10n/nl.json`
- [x] Implement: `savedViewDeleteStays` prop; `deleteViewMessage` uses the page's sentence and names the view in both looks (board DqFilterVerwijderen)
- [x] Test: `tests/components/CnIndexPageDeleteViewConfirmBody.spec.js`
