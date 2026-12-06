# Tasks: dialog-shell

## 1. The shell in CnDialog

### Task 1.1: Header anatomy in both looks
- **spec_ref**: `openspec/changes/dialog-shell/specs/dialog-system/spec.md#requirement-req-dg-022-one-dialog-shell-for-every-conduction-dialog`, `#requirement-req-dg-023-the-header-kicker-left-aligned-title-close-in-line`
- **files**: `src/components/CnDialog/CnDialog.vue`, `src/components/CnDialogHeader/CnDialogHeader.vue`, `src/css/dialog.css`, `tests/components/CnDialogShell.spec.js` (new)
- [x] `kicker` prop (with `eyebrow` as alias), header in both looks, title as `h2` with a generated id, close button in line and disabled while loading, `titleId` slot prop on `header`
- [x] Kicker type 13 px / 600, `--color-text-maxcontrast`, sentence case, as the boards draw it; replaces the eyebrow rule of `screens-dialog-parity`
- [x] Before `screens-dialog-parity` is archived, amend its requirement "A dialog can carry an eyebrow and a subtitle" to this kicker rule (13 px / 600, muted, sentence case), so the archive does not bring the uppercase primary-tone eyebrow back
- [x] Unit tests: both looks, kicker present and absent, alias, replaced header keeps the label

### Task 1.2: Accessible name, focus and Escape
- **spec_ref**: `#requirement-req-dg-015-accessibility-focus-trap-aria-and-dismissal-prevention-during-loading`
- **files**: `src/components/CnDialog/CnDialog.vue`, `tests/a11y/CnDialogShell.a11y.spec.js` (new)
- [x] `aria-labelledby` on the dialog element to the visible title; NcDialog's own heading left out or removed from the accessibility tree (design D2: check `NcModal` `labelId` against the installed `@nextcloud/vue` 9 first)
- [x] axe run on an open dialog in both looks; accessible name equals the title

### Task 1.3: One scroll area
- **spec_ref**: `#requirement-req-dg-024-the-body-is-the-dialogs-one-scroll-area`
- **files**: `src/css/dialog.css`, the library's dialog styles, `tests/css/dialogShellScroll.spec.js` (new)
- [x] Column layout, body `overflow-y: auto`, height capped at viewport minus 32 px; remove `max-height` and `overflow` from content inside dialog bodies, except fixed-height lists named in a comment
  - 5 Dec (or-11): `src/css/dialog.css` shell rules (container capped at 100dvh - 32px in the Nextcloud look, the board look keeps its top-offset cap; container `overflow: hidden`; body `overflow-y: auto`; footer `flex: none`). CnPageConfigModal's section lost its 55vh scroll; the mass delete/copy lists and CnUserSettingsDialog carry `@dialog-shell fixed-height list`. `tests/css/dialogShellScroll.spec.js`.

### Task 1.4: Footer and danger variant
- **spec_ref**: `#requirement-req-dg-025-the-footer-cancel-then-the-primary-action-right-aligned`, `#requirement-req-dg-026-the-danger-variant-for-destructive-confirms`
- **files**: `src/components/CnDialog/CnDialog.vue`, `src/components/CnDialogActions/CnDialogActions.vue`, `src/dialogs/CnConfirmDialog.vue`, `src/components/CnDeleteDialog/CnDeleteDialog.vue`, `src/components/CnMassActionDialog/CnMassActionDialog.vue`, `src/dialogs/CnFilesWidgetDeleteDialog.vue`
- [x] `CnDialogActions` as the default footer; tertiary actions at the start
  - 5 Dec (or-11): the built-in footer already draws CnDialogActions' order (Cancel, then the primary with its named loading icon); with built-in buttons the `actions` slot now goes into `.cn-dialog__tertiary` (`margin-inline-end: auto`), at the start of the footer.
- [x] `variant` (`default`, `danger`, `error` read as `danger`); initial focus on Cancel for `danger`
- [x] Unit tests: order, loading, danger fill class, initial focus
  - 5 Dec (or-11): `tests/components/CnDialogShell.spec.js` (tertiary block, Cancel then primary, danger -> error fill + `cn-dialog--danger` + Cancel marked `data-cn-dialog-cancel`, restore keeps the default fill; loading case already there). 9 of the new assertions fail on development without this change.

## 2. Library dialogs onto the shell (design D4)

- [x] 2.1 CnConfirmDialog and CnWriteConfirmDialog
  - 5 Dec (or-11): CnConfirmDialog was already on CnDialog; CnWriteConfirmDialog moved from NcDialog onto CnDialog (confirm width, `error`/`danger` -> danger variant, focus on Cancel). `tests/components/CnWriteConfirmDialogShell.spec.js`.
- [x] 2.2 CnAddWidgetModal, CnWidgetStyleEditorModal, CnWidgetVisibilityRulesModal, CnPageConfigModal (the ones launchpad opens)
  - 5 Dec (or-11): CnAddWidgetModal was already on CnDialog; the other three moved from NcDialog onto CnDialog. Style editor footer: Delete and Reset (tertiary) at the start, then Cancel (secondary, `data-cn-dialog-cancel`), then Save; visibility rules: Cancel secondary, then Save. `tests/dialogs/dialogShellLaunchpadDialogs.spec.js` (5 of 6 fail on development).
- [x] 2.3 The nine `CnEdit*Modal`
  - 5 Dec (or-11): all nine moved from NcDialog onto CnDialog; the "Add …" button of seven is a tertiary action at the start of the footer, Done stays the primary at the end, its loading icon is named "Loading …"; CnEditDataModal ends in one Close. `tests/dialogs/dialogShellEditModals.spec.js` (the old CnEditMenuModal fails 3 of its assertions).
- [x] 2.4 The six flow dialogs and CnRunNodeDialog
  - 5 Dec (or-11): CnFlowEdgeEditModal (confirm width), CnFlowNodeEditModal, CnFlowPublishDialog, CnFlowSettingsModal, CnFlowStepPickerModal (browse width) and CnRunNodeDialog moved from NcDialog onto CnDialog; Remove connection / Remove step are tertiary at the start of the footer, Cancel carries `data-cn-dialog-cancel`, loading icons named. CnFlowEditModal (size full, deprecated) is a full-screen editor and carries `@dialog-shell exclude`; its discard confirm is a danger CnDialog. `tests/dialogs/dialogShellFlowDialogs.spec.js` (12 of 16 fail on development).
- [x] 2.5 CnJourneyDialog, CnObjectMetadataModal, CnTaskFormDialog, CnTaskDelegateDialog, CnAiHistoryDialog, CnRelationLinkModal, CnReplaceValuesDialog, CnSmartPasteDialog
  - 5 Dec (or-11): all eight moved from NcDialog onto CnDialog (small -> confirm width, large -> browse width; `open` / `update:open` still fall through to NcDialog); Cancel marked `data-cn-dialog-cancel`, loading icons named. `tests/dialogs/dialogShellMiscDialogs.spec.js` (15 of 21 fail on development); CnTaskFormDialog.spec stubs CnDialog as it stubbed NcDialog.
- [x] 2.6 The integration pickers and create dialogs (`Cn*Picker`, `Cn*Create`, `CnFormPicker`, `CnFormCreate`)
  - 5 Dec (or-11): all 33 (31 `Cn*Picker` / `Cn*Create` components plus CnFormPicker and CnFormCreate) moved from NcDialog onto CnDialog (small -> confirm, large -> browse width); Cancel marked `data-cn-dialog-cancel` in 27, loading icons named. 238 suites / 1942 tests green.
- [x] 2.7 `tests/build/dialogShellAdoption.spec.js`: no `NcDialog` or `NcModal` outside `CnDialog` and the three exemptions
  - 5 Dec (or-11): scans every `Cn*Dialog`, `Cn*Modal`, `Cn*Picker` and `Cn*Create` under `src/`: none mounts NcDialog/NcModal except CnDialog, CnCommandPalette, CnFilePreview, CnWalkthrough and files with a reason-bearing `@dialog-shell exclude` (CnFlowEditModal, a deprecated full-screen editor); none hides NcDialog's name with its own CSS. Reverting one picker to NcDialog fails it. CnFilesBrowser and CnLogsPage still mount NcDialog but are pages, not dialog components; left for the fleet pass.
- [x] Each group: its unit tests still pass, docs in `docs/components/` updated (kicker, variant, slots)
  - 5 Dec (or-11): each group's suites green in its PR (#2980 #2987 #2991 #2996 #3000 #3010); cn-dialog.md gained the tertiary-actions and one-scroll-area text, six component docs say CnDialog instead of NcDialog.

## 3. Launchpad migration (first consumer; launchpad's own change and PR)

- [x] 3.1 Raise `@conduction/nextcloud-vue` to the release with the shell (launchpad#2618: ^2.257.0)
- [ ] 3.2 The 13 `NcDialog` dialogs in `src/dialogs/` onto `CnDialog` or CnConfirmDialog (design D5); delete, discard and revoke confirms use `variant="danger"`
  - Progress 29 Nov 2026: 12 of 13 on `CnDialog` (launchpad#2618 #2619 #2620); DeleteDashboardDialog, DeleteTenantThemeDialog and RevokeEmbedTokenDialog use `variant="danger"`. Open: PublicSharePasswordDialog (the public share page imports `@nextcloud/vue/components/NcDialog` directly), and EditDraftLeaveDialog's discard button (board LpWijzigingenWeggooien draws Weggooien beside Verder bewerken; the REQ-DG-026 scenario wants a danger "Discard changes" primary: reconcile first).
- [ ] 3.3 The 14 `NcModal` modals in `src/modals/` onto `CnDialog` (SetupWizardModal onto CnWizardDialog; WidgetMovePanel is the exception: a panel, not a dialog, marked `@dialog-shell exclude a positioned panel, not a dialog`), so 13 modals move; the five per-dialog headers go, the dashboard name passes as `kicker`
  - Progress 29 Nov 2026: VisibilityRulesModal, RolePermissionEditorModal (launchpad#2622) and PreviewModal (#2623) on `CnDialog`, own headers gone. Open: AcknowledgementReport, Announcement, BookmarkImport, DashboardConfig, RunDetail, ScheduledExport, TemplateEditor, TemplateResync, WidgetPicker; SetupWizard onto CnWizardDialog.
- [ ] 3.4 Remove `src/styles/modals.css` rules for `.modal-header__name`, `.launchpad-modal__kicker`, `.launchpad-modal__title`; launchpad e2e: kicker, title, close in line, Cancel then primary, focus on Cancel for a danger confirm, Escape closes, one scroll area in DashboardConfigModal
- [ ] 3.5 Pixel check against LpWidgetKiezen, LpWidgetInstellen, LpDashboardInstellingen, LpVersies and, once on design-system main, LpWijzigingenWeggooien, LpWidgetVerwijderen, LpDashboardVerwijderen, LpVersieTerugzetten

## 4. Fleet migration (one PR per app, after launchpad)

- [ ] 4.1 Inventory per app: every `src/dialogs/` and `src/modals/` file that mounts `NcDialog` or `NcModal` or draws its own title
  - Inventory 6 Dec 2026 (or-x8), `src/dialogs/` + `src/modals/` files that mount `NcDialog` or `NcModal` on the development heads: dossiq fdafd835 58 (26 already on a Cn shell), 41 once dossiq#8458 and #8461 land; pipelinq f01bc4d 0 (73 on the shell); portaliq 2f87873 3 (`ExampleModal`, `ArticleEditModal`, `TrafficRecordingPlayer`; 14 on the shell). None of the three mounts either outside those folders. Still to count: shillinq, learniq, planninq and the rest; own-title CSS not yet counted.
- [ ] 4.2 dossiq, pipelinq, portaliq first (the build order of 30 Oct), then shillinq, learniq, planninq, then the rest of the core apps
  - Progress 6 Dec 2026 (or-x8): dossiq#8458 (8 dialogs: DeleteRolDialog danger confirm with focus on Cancel, EndAssignmentDialog confirm, six form dialogs) and dossiq#8461 (nine form dialogs), both verified by dossiq's full vitest and build. pipelinq is done. Open: dossiq's 41 (the large viewers and the `src/modals/` editors), portaliq's 3.
  - Progress 6 Dec 2026 later (or-x8): dossiq#8463 (12), #8472 (6), #8473 (4), #8474 (10 large/full dialogs, sizes kept), #8475 (InitiatorPickerModal) merged; dossiq#8480 (the last 8 `NcModal` editors and panels: MandaatEditor width `wizard`, LinkToCaseDialog in the board look with `kicker`/`subtitle`) and portaliq#3805 (ArticleEditModal, TrafficRecordingPlayer, ExampleModal) open, verified by each app's tests and build. Once those two land, dossiq, pipelinq and portaliq mount no `NcDialog`/`NcModal` directly. shillinq#3634 (all 34 `src/modals/` dialogs, vitest 3459/3460 with the one development red) open too, and learniq#3152 (all 11 `src/dialogs/`, js-unit 1543/1543, build ok). planninq#1471 (all 22 `src/dialogs/`, vitest = development baseline, build ok) open. With those merged, the first-wave apps of 4.2 (dossiq, pipelinq, portaliq, shillinq, learniq, planninq) mount no `NcDialog`/`NcModal` directly; next is the rest of the core apps: integriq#4377 (slice 1, 15 of 41; 26 left, mostly `NcModal` editors with own headings in `src/modals/`).
  - Progress 6 Dec 2026 04:40Z (or-x8): all of the above merged (dossiq#8480, portaliq#3805, shillinq#3634, learniq#3152, planninq#1471, integriq#4377). integriq#4378 (the last 6 `NcDialog` editors) and integriq#4379 (the last 20 `NcModal` dialogs: h2 to `name`, footer rows to `#actions`) merged, vitest 2684/2684 and build each. integriq now mounts no `NcDialog`/`NcModal` directly.
  - filinq#2688 merged (31 `NcDialog` + 15 `NcModal` dialogs, on its pinned 2.270.0 which already ships CnDialog; jest 805/805, vitest, build). filinq mounts no `NcDialog`/`NcModal` directly. Left (code search, default branches): decidiq, buildiq, keepiq, hermiq, stackiq, larpinq, versioniq.
  - versioniq#962 merged (17 `NcDialog` dialogs; import and tag only, `:buttons` footers fall through to NcDialog).
  - larpinq#1236 merged (10 `NcDialog` dialogs). Left: decidiq, buildiq, keepiq, hermiq, stackiq.
  - keepiq#2040 merged (48 `NcDialog` dialogs, vitest 7584/7584). Left: decidiq, buildiq, hermiq, stackiq.
  - decidiq#2693 merged (58 `NcDialog` + 1 `NcModal`). buildiq#2107, #2108, #2109, #2110 merged (35 `NcDialog`, 14 `NcModal` editors). hermiq#2216, #2217 merged (14 `NcDialog`, 46 `NcModal` editors: heading text to `name`, last-child footers to `#actions`). stackiq#2443 merged (24 `NcDialog` + 4 `NcModal`). humaniq#1437 merged (2 `NcDialog`). opencatalogi#3580 merged (27 `NcDialog`) and opencatalogi#3581 merged (the last 13 `NcModal`: heading text to `name`, HarvestConflict's feed line to `kicker`, the listing edit's title to `subtitle`; the two form dialogs keep their footer inside the `<form>`). openregister mounts none (only `ConfirmDialogFrame`, already on the shell). Every core app except launchpad and thematiq (local agents) now mounts no `NcDialog`/`NcModal` directly; 4.2 is done for them once those two are checked.
- [ ] 4.3 Each app: dialogs onto the shell, own header CSS removed, e2e for one confirm and one form dialog
  - CSS sweep 6 Dec 2026 (or-x8), development heads: scoped rules left for a title, context line or footer row that the shell now draws were removed in opencatalogi#3582 (13 dialogs) and buildiq#2111 (9 dialogs), both merged. dossiq, pipelinq, portaliq, shillinq, learniq, planninq, integriq, filinq, versioniq, larpinq, keepiq, decidiq, hermiq, stackiq and humaniq have none left (the unreferenced rules that remain there are dynamic modifiers or dead body CSS, not header CSS). Open for 4.3: the e2e per app (one confirm, one form dialog) on a live stack.

## 5. Verification

- [x] 5.1 `npm test` and `npm run build`; a11y suite green
  - 5 Dec 2026 ~20:55Z (or-11), development after #3010: `npm run build` exit 0; full jest 3313/3315 suites, 24655/24657 tests. Two reds, neither in a dialog file: `tests/utils/validateManifest.workplacePrimitives.spec.js` (banner "rejects a third action": the schema accepts three actions) and `tests/l10n/catalogueCoversSource.spec.js` (baseline still lists "Drop files here", which now has Dutch: drop it from the baseline). Tick once both are fixed.
  - 5 Dec 2026 ~23:39Z (or-x8), development 69de2776 plus this PR (both reds fixed: the banner schema test now accepts a third action, since the attention card caps what it shows through `maxActions`; "Drop files here" left the nl baseline): full jest 3324/3324 suites, 24717/24717 tests; `npm run build` exit 0; `npm run check:a11y` 37/37 suites, 176/176 tests.
- [ ] 5.2 Pixel check of CnConfirmDialog (default and danger) and CnAddWidgetModal against the boards, result in the PR
  - Measured 5 Dec 2026 ~23:50Z (or-x8), danger `CnDialog` in the board look (`width="confirm"`, harness `?l8=dialog-shell-journeys`, 1440x1000) against design-system main `zuiddrecht/LpDeleteDashboard`: radius 12, title 20/700, kicker above the title, close 36x36 round on the title line, footer padding 16px 24px with a 1px top rule, gap 10, Cancel then the filled primary at the end, both 40 high with radius 8: all as drawn. Differs: width 560 against the board's 520 (LpRemoveWidget and LpDiscardChanges draw 480); the canon fixes `confirm` at 560 (UNIFORM-canon section 5, `DIALOG_WIDTHS`) and KqBulkDelete, BqDeleteApp and OcDeletePublication draw 560, so the Lp boards are the outliers, queued as a DECISION, not changed here. The danger primary's side padding is 16 against the board's 18. Body type and colours depend on the Zuiddrecht theme, which the library harness does not load. CnAddWidgetModal (board LpChooseWidget) not measured yet.
- [x] 5.3 e2e (`e2e/dialog-shell.e2e.js`): the scenarios tagged `@e2e` in the delta
  - 5 Dec 2026 ~23:55Z (or-x8): `e2e/dialog-shell.e2e.js` on the harness scenario `?l8=dialog-shell-journeys`, six journeys in both looks (kicker above the title with close on its line; one scroll in the body; Cancel then Save at the footer end; danger confirm opens on Cancel with the error fill; accessible name is the title only; Tab stays inside and closing returns the focus to the trigger), 12/12 green, and 21/21 with the other dialog e2e specs. The last journey found a defect: a danger dialog left the focus on the page body when it closed (the trap returned it to Cancel, which `focusCancelOnOpen` had focused). Fixed in `CnDialog` (`returnFocusToTrigger`), unit-tested in `CnDialogDanger.spec.js` (fails without the fix).

## 6. Gate (hydra)

- [ ] 6.1 A shell check beside the modal-isolation gate (design D6): a dialog file that mounts `NcDialog` or `NcModal` directly or hides `.modal-header__name` is a finding unless it carries `@dialog-shell exclude {reason}`; fixture tests in hydra
  - Built 6 Dec 2026 (or-x8): gate 125 `dialog-shell` in conduction/hydra-gates (ConductionNL/.github#1030, `scripts/lib/check_dialog_shell.py`; the gates moved from hydra to .github). It checks the rendered template (a multi-line `<NcDialog`, never `<NcDialogButton>`, commented-out markup or prose in `<script>`) and `<style>` without its CSS comments; a marker without a reason is a finding. Tests: `test_check_dialog_shell.py` 13/13, `test_gate125_dialog_shell.sh` 8/8 through the real runner. On dossiq development: 93 dialog files checked, none flagged. Skill `hydra-gate-dialog-shell` merged in hydra#819. Tick once .github#1030 is on main (coordinator merge).
