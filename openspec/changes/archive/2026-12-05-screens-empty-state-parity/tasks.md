# Tasks: screens-empty-state-parity

## Implementation Tasks

### Task 1: The card-size empty state
- **spec_ref**: `openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-the-card-size-empty-state`
- **files**: `src/components/CnWidgetEmptyState/CnWidgetEmptyState.vue`
- [x] Implement: `size` prop, card values, board default
- [x] Test: sizes asserted in jest (class per size, board default, compact and explicit size win); pixel check in a browser — not run: needs a browser

### Task 2: The library's empty states use it
- **spec_ref**: `openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-the-librarys-empty-states-use-it`
- **files**: `src/components/CnIndexPage/CnIndexPage.vue`, `src/components/CnCardGrid/CnCardGrid.vue`, `src/components/CnDashboardPage/CnDashboardPage.vue`, `src/components/CnObjectKanban/CnObjectKanban.vue`, `src/components/CnDetailWidgetHost/CnDetailWidgetHost.vue`, `src/components/CnRelatedObjectsWidget/CnRelatedObjectsWidget.vue`, `src/components/CnTabsWidget/CnTabsWidget.vue`, `src/components/CnObjectList/CnObjectList.vue`, `src/components/CnFilesBrowser/CnFilesBrowser.vue`
- [x] Implement: switch on `cnLook` (via the internal `CnEmptyContent` adapter; CnAppRoot gains a `look` prop that provides `cnLook`, since `screens-dialog-parity` has not landed), keep the `empty` slots, error variant
- [x] Test: board look (CnCardGrid, CnObjectList, adapter) renders CnWidgetEmptyState inside the card; Nextcloud look renders NcEmptyContent

### Task 3: Only a drop zone is dashed
- **spec_ref**: `openspec/changes/screens-empty-state-parity/specs/empty-state/spec.md#requirement-only-a-drop-zone-is-dashed`
- **files**: `src/components/CnFileField/CnFileField.vue`, `src/components/CnFilesBrowser/CnFilesBrowser.vue`
- [x] Implement: drop zone values; no dashed empty state elsewhere
  - CnFilesBrowser done (5 Dec 2026): in the board look, an empty folder the user may change draws one dashed drop-zone button (`cn-files-browser__dropzone`: 2px dashed `--color-border-dark`, radius 12px, padding 22px, 28px Upload icon in `--color-primary-element`, `emptyLabel` 15px/700, `emptyHint` 14px grey) instead of the empty state; read-only folders and the Nextcloud look keep the empty state. No dashed empty state exists elsewhere.
  - CnFileField done (5 Dec 2026): in the board look a field that takes dropped files draws one dashed block (`cn-file-field__zone`, same values) around a 28px Upload icon, the line "Drop files here" (15px/700), the sentence "Or use the button below." (14px grey) and its buttons, in place of the "Or drop files here." hint. The label stays outside. Strings added to en and nl (the only catalogues that carry this field's strings). jest `CnFileFieldBoardDropZone.spec.js` 3 passed.
- [x] Test: one block on an empty, writable files tab
  - jest `tests/components/CnFilesBrowserBoardDropZone.spec.js` (3 passed; removing the look guard turns one red), Playwright `e2e/screens-empty-state-drop-zone.e2e.js` on the files tab harness with `&look=board` (2 passed, 5 Dec 2026): computed 2px dashed, radius 12px, padding 22px, 28px icon, 15px/700 line, 14px hint, no second empty state; a read-only folder keeps the empty state.

### Task 4: Documentation
- **files**: `docs/components/cn-widget-empty-state.md`
- [x] JSDoc on `size`; a note on the one empty state of the board look
