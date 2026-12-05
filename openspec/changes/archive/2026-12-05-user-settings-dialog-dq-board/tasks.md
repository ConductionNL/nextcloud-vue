# Tasks: user-settings-dialog-dq-board

### Task 1: The user settings dialog follows the Dq board
- **spec_ref**: `openspec/changes/user-settings-dialog-dq-board/specs/user-settings-dialog-dq-board/spec.md#requirement-the-user-settings-dialog-follows-the-dq-board`
- **files**: `src/components/CnUserSettingsDialog/CnUserSettingsDialog.vue`, `src/css/dialog.css`, `src/components/CnAppRoot/CnAppRoot.vue`, `docs/components/cn-app-root.md`
- [x] Implement: the layout, stacked sections, close icon, note under the sections
- [x] Test: `tests/components/CnUserSettingsDialogDqBoard.spec.js` (replaces `CnUserSettingsDialogOneSection.spec.js`)

### Task 2: A board dialog can leave out its header
- **spec_ref**: `openspec/changes/user-settings-dialog-dq-board/specs/user-settings-dialog-dq-board/spec.md#requirement-a-board-dialog-can-leave-out-its-header`
- **files**: `src/components/CnDialog/CnDialog.vue`, `docs/components/cn-dialog.md`
- [x] Implement: `headless`
- [x] Test: `tests/components/CnUserSettingsDialogDqBoard.spec.js`

### Task 3: Redraw the Pt board
- [x] design-system PR: PqPersoonlijk follows NcAppInstellingen
  - Done in design-system b019339a and #1069 (205f9289): the board (now `pipelinq/PqPersonal`, ADR-007 rename #1276) draws
    the shared `NcAppSettings` part, the same one `dossiq/DqPersonalSettings` uses: 900px, title on the tinted
    navigation, sections stacked on white, close icon, saved-at-once line under the sections, no eyebrow or subtitle.
    Checked against design-system main 5b0aafe on 5 Dec 2026.
