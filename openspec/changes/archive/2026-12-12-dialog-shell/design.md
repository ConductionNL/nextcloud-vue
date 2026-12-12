# Design: dialog-shell

## D1. `CnDialog` is the shell, not a new component

`CnDialog` already owns the board header (`CnDialogHeader`), the state cards, the notices and the built-in footer
buttons, and 29 library dialogs render through it. A second shell component would split them again. The change
therefore widens `CnDialog`:

- the header anatomy (kicker, left title, close in line) holds in both looks; the look decides sizes and colours only;
- `kicker` is the prop name the boards and `CnAddWidgetModal` use; `eyebrow` is read when `kicker` is empty;
- `variant` (`default` or `danger`) sets the primary's fill; `primaryVariant="error"` keeps working;
- `CnDialogActions` is the default footer, so a hand-built dialog passes `primaryLabel` and listens to `primary` and
  `close` instead of drawing two buttons.

The slot contract stays: `header` replaces the header, the default slot is the body, `actions` adds buttons before the
built-in ones, `footer` replaces the whole footer. A dialog that replaces the header MUST still render a title element
with the id `CnDialog` hands it through the slot props (`titleId`), so REQ-DG-015 holds.

## D2. The accessible name is the visible title

Today the visible title is `aria-hidden` and NcDialog's own heading, visually hidden, names the dialog. That works, but
the brief and REQ-DG-015 want the dialog labelled by what a sighted user reads. `CnDialog` renders the title as an `h2`
with a generated id and points the dialog element's `aria-labelledby` at it; NcDialog's own heading is not rendered (or,
if `@nextcloud/vue` 9 gives no way to leave it out, it is removed from the accessibility tree so the title is announced
once). The builder checks which of the two the installed `@nextcloud/vue` allows (`NcModal` takes `labelId`; whether
`NcDialog` forwards it decides whether `CnDialog` keeps `NcDialog` or wraps `NcModal` and draws the footer itself).

Focus trap, focus return and Escape stay NcModal's; the shell only keeps them wired (`noClose` while loading).

## D3. One scroll area

The dialog container is a column: header, body, footer. Only the body has `overflow-y: auto`, with
`overscroll-behavior: contain`; the container's height is capped at the viewport minus the 32 px gutter. Library
content placed in a dialog body (forms, tab panels, the widget picker's grid) loses its own `max-height` and `overflow`
rules, except a list the board draws at a fixed height (a picker's results list, a code editor), which keeps its own
scroll area and a visible focus ring.

## D4. Inventory: library dialogs not on the shell yet

Mount `NcDialog` or `NcModal` themselves (29):
CnJourneyDialog, CnObjectMetadataModal, CnTaskFormDialog, CnTaskDelegateDialog, CnAddWidgetModal, CnAiHistoryDialog,
CnEditActionsModal, CnEditDataModal, CnEditMenuModal, CnEditPagesModal, CnEditSettingsModal, CnEditSetupModal,
CnEditSidebarModal, CnEditSupportModal, CnEditWalkthroughModal, CnFlowEdgeEditModal, CnFlowEditModal,
CnFlowNodeEditModal, CnFlowPublishDialog, CnFlowSettingsModal, CnFlowStepPickerModal, CnPageConfigModal,
CnRelationLinkModal, CnReplaceValuesDialog, CnRunNodeDialog, CnSmartPasteDialog, CnWidgetStyleEditorModal,
CnWidgetVisibilityRulesModal, CnWriteConfirmDialog.

Integration pickers and create dialogs (`Cn*Picker`, `Cn*Create`, `CnFormPicker`, `CnFormCreate`: 33 `NcDialog`
and 1 `NcModal`) are dialogs too and move in the same pass.

Wrap another `Cn*` dialog and follow it for free: CnEmailLinkDialog (CnEmailPicker), CnMassDeleteDialog
(CnMassActionDialog), CnSchemaFormDialog (CnTabbedFormDialog), CnQuickEditDialog (CnConfirmDialog, CnFormDialog).

Not dialogs in this sense, keep their own chrome: CnCommandPalette, CnFilePreview, CnWalkthrough.

## D5. Launchpad inventory (first consumer)

`NcDialog` (13): CreateGroupDashboardModal, DeleteDashboardDialog, DeleteTenantThemeDialog, EditDraftLeaveDialog,
GroupDashboardRenameDialog, KioskPlaylistDialog, ManageGroupDashboardsModal, OfficeFileDialog,
PublicSharePasswordDialog, ReadConfirmationDialog, RevokeEmbedTokenDialog, RoleLayoutDefaultEditorDialog,
ShippedTemplateUpdateDialog (all in `src/dialogs/`).

`NcModal` (14): AcknowledgementReportModal, AnnouncementModal, BookmarkImportModal, DashboardConfigModal, PreviewModal,
RolePermissionEditorModal, RunDetailModal, ScheduledExportModal, SetupWizardModal, TemplateEditorModal,
TemplateResyncModal, VisibilityRulesModal, WidgetMovePanel, WidgetPickerModal (all in `src/modals/`).

Own kicker and title (`.launchpad-modal__kicker`, `.launchpad-modal__title`): DashboardConfigModal, PreviewModal,
RunDetailModal, ScheduledExportModal, VisibilityRulesModal. `src/styles/modals.css` (hidden NcModal name, 720 px frame,
kicker and title type) goes once they are on the shell.

`WidgetMovePanel` is a positioned panel, not a dialog, and is an exception (decided 29 Nov 2026): it keeps its own
chrome and carries `@dialog-shell exclude a positioned panel, not a dialog` in its docblock. `SetupWizardModal` moves onto `CnWizardDialog`, which is on
the shell already.

## D6. The gate

The rule "no app dialog draws its own header" needs a mechanical check or it drifts back. The check is a small scan,
added to the hydra modal-isolation gate's family: a `.vue` file under `src/dialogs/` or `src/modals/` that mounts
`NcDialog` or `NcModal` directly, or that styles `.modal-header__name`, is a finding unless it carries a reason-bearing
`@dialog-shell exclude {reason}`. The gate is hydra's work; this change only states the rule (REQ-DG-027) and lists the
task.
