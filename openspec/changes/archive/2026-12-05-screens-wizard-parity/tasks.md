# Tasks: screens-wizard-parity

## Implementation Tasks

### Task 1: The board stepper
- **spec_ref**: `openspec/changes/screens-wizard-parity/specs/wizard-dialog/spec.md#requirement-the-board-stepper`
- **files**: `src/components/CnStepper/CnStepper.vue` (new, internal), `src/components/CnWizardDialog/CnWizardDialog.vue`
- [x] Implement: extract the stepper into CnStepper with a `look` prop; board styles for the three states
- [x] Test: classes and icons per state; the Nextcloud look renders the stacked stepper unchanged

### Task 2: The stepper is an ordered list with the current step marked
- **spec_ref**: `openspec/changes/screens-wizard-parity/specs/wizard-dialog/spec.md#requirement-the-stepper-is-an-ordered-list-with-the-current-step-marked`
- **files**: `src/components/CnStepper/CnStepper.vue`, `tests/a11y/CnWizardDialog.a11y.spec.js`, e2e specs that select `role="tab"` inside a wizard
- [x] Implement: `ol`/`li`, `aria-current`, jump-back buttons, hidden "completed" text
- [x] Test: axe clean in both looks; focus order with and without `allowJumpBack` (`tests/a11y/CnWizardParity.a11y.spec.js`; no e2e spec in the repo selected `role="tab"` inside a wizard)

### Task 3: The wizard eyebrow names the step
- **spec_ref**: `openspec/changes/screens-wizard-parity/specs/wizard-dialog/spec.md#requirement-the-wizard-eyebrow-names-the-step`
- **files**: `src/components/CnWizardDialog/CnWizardDialog.vue`, `src/components/CnSetupWizard/CnSetupWizard.vue`
- [x] Implement: `eyebrowContext`, `stepEyebrow`, pass through from CnSetupWizard (CnSetupWizard has one root, so the attributes fall through to CnWizardDialog without a change of its own)
- [x] Test: the eyebrow text on step change; translated placeholders

### Task 4: The wizard footer
- **spec_ref**: `openspec/changes/screens-wizard-parity/specs/wizard-dialog/spec.md#requirement-the-wizard-footer`
- **files**: `src/components/CnWizardDialog/CnWizardDialog.vue`
- [x] Implement: chevron icons, `submitIcon`, `wizard` width
- [x] Test: button order and icons on first, middle and last step

### Task 5: A stepped form page uses the board stepper and footer
- **spec_ref**: `openspec/changes/screens-wizard-parity/specs/wizard-dialog/spec.md#requirement-a-stepped-form-page-uses-the-board-stepper-and-footer`
- **files**: `src/components/CnFormPage/CnFormPage.vue`, `src/components/CnStepper/CnStepper.vue`, `e2e/screens-wizard-parity.e2e.js`
- [x] Implement: card, stepper, hairline footer with Cancel or Previous left and the primary right (adds `cancelRoute` and a `cancel` event)
- [x] Test: footer positions in a browser against `buildiq/BqDataImporteren` — measured in a browser: 28px stepper circles, aria-current on the current step, Back/Cancel left of Next, Cancel left of the primary on a stepped form page; `e2e/screens-form-dialog-wizard-parity.e2e.js` (the library harness, not a live Nextcloud)

### Task 6: Documentation
- **files**: `docs/components/cn-wizard-dialog.md`, `docs/components/cn-form-page.md`
- [x] JSDoc on the new props; a board-look screenshot per component — JSDoc and the `docs/components/cn-wizard-dialog.md` / `cn-form-page.md` sections are written. Screenshots taken 5 Dec 2026 in Chromium from the library harness (`?screensform=wizard`, `?screensform=steps`, 1280px at 2x): `docusaurus/static/img/screenshots/cn-wizard-dialog.png` and `cn-form-page-steps.png`, placed in both docs pages.
