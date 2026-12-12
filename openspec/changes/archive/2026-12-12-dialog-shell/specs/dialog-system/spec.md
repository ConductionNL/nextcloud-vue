# Delta: dialog-system (dialog-shell)

## ADDED Requirements

### Requirement: REQ-DG-022 One dialog shell for every Conduction dialog

Every Conduction dialog MUST render through `CnDialog`, in the Nextcloud look and in the board look: one header, one
body and one footer, in that order. `CnDialog` MUST offer a `header` slot that replaces the header (with `titleId` as a
slot prop), a default slot for the body, an `actions` slot for buttons before the built-in ones and a `footer` slot
that replaces the whole footer. The look MUST change sizes and colours only, never the anatomy.

#### Scenario: A Nextcloud-look dialog has the shell anatomy
- GIVEN an app whose manifest sets no `look`
- WHEN it opens CnConfirmDialog with `name="Remove member"` and `kicker="Permits team"`
- THEN the dialog shows "Permits team" above a left-aligned title "Remove member", the close button on the title's line, the body, and a footer with Cancel and the primary action
- AND no centred NcDialog title is visible

@e2e exclude the anatomy is DOM order and classes on one component in both looks; asserted in tests/components/CnDialogShell.spec.js (kicker, title, close in one header row, footer last), the pixel check against the boards is task 5.2

#### Scenario: A board-look dialog has the same anatomy
- GIVEN an app with `look: "board"`
- WHEN it opens the same CnConfirmDialog
- THEN the header, body and footer are in the same order with the board sizes (20 px / 700 title, 36 px round close, 40 px footer buttons)

@e2e exclude same component, other look; asserted in tests/components/CnDialogShell.spec.js with `look="board"`, pixels in task 5.2

#### Scenario: A replaced header keeps the label
- GIVEN a dialog that fills the `header` slot
- WHEN it renders the title with the `titleId` it receives
- THEN the dialog is still labelled by that title (REQ-DG-015)

@e2e exclude a slot-prop contract; asserted in tests/components/CnDialogShell.spec.js by reading `aria-labelledby` against the slotted element's id

### Requirement: REQ-DG-023 The header: kicker, left-aligned title, close in line

The shell header MUST hold, from the start: an optional kicker, the title under it, and the close button at the top
end on the title's line. The kicker MUST render only when `kicker` (or its alias `eyebrow`) is not empty, as 13 px /
600 text in `--color-text-maxcontrast`, in the case it was written in (no uppercase transform), 4 px above the title.
The title MUST be an `h2`, left-aligned (start-aligned in a right-to-left language), 20 px / 700 in the board look and
the Nextcloud heading size in the Nextcloud look. The close button MUST be a tertiary icon button with the accessible
name "Close", vertically centred on the title's first line, and MUST be disabled while the dialog is loading. The
kicker MUST NOT be a heading and MUST NOT be part of the dialog's accessible name.

#### Scenario: The dashboard name above the title
- GIVEN CnAddWidgetModal opened from the dashboard "Managementinformatie" for the type "Live data" (board LpWidgetInstellen)
- WHEN it renders
- THEN "Managementinformatie" sits above "Set up widget: Live data" in 13 px / 600 muted text, not in capitals
- AND the close button sits at the top end on the title's line

@e2e the widget dialog shows the dashboard name above its title and the close button on the title line

#### Scenario: No kicker, no empty line
- GIVEN a dialog without `kicker` and without `eyebrow`
- WHEN it renders
- THEN no kicker element is rendered and the title starts at the header's top padding

@e2e exclude conditional rendering on one prop; asserted in tests/components/CnDialogShell.spec.js

#### Scenario: The alias still works
- GIVEN an existing caller that passes `eyebrow="Convert · PQ-2026-0417"` and no `kicker`
- WHEN the dialog renders
- THEN the text shows as the kicker

@e2e exclude a prop alias; asserted in tests/components/CnDialogShell.spec.js

### Requirement: REQ-DG-024 The body is the dialog's one scroll area

The shell MUST cap the dialog's height at the viewport height minus 32 px and MUST let only the body scroll; the header
and the footer MUST stay in view. Library content placed in the body MUST NOT set its own `max-height` with
`overflow: auto` or `scroll`, so the dialog shows no scroll area inside its scroll area. A list a board draws at a fixed
height (a picker's results, a code editor) MAY keep its own scroll area and MUST then be reachable by keyboard with a
visible focus ring.

#### Scenario: A long form scrolls once
- GIVEN CnFormDialog with 30 fields on a 900 px high viewport
- WHEN the user scrolls the body
- THEN the title and the footer buttons stay visible, and the page shows exactly one scrollbar inside the dialog

@e2e a long form dialog scrolls in its body only, title and footer stay in view

#### Scenario: A tab panel adds no second scroll area
- GIVEN launchpad's dashboard settings dialog on its General tab (board LpDashboardInstellingen)
- WHEN the panel is taller than the dialog
- THEN the dialog body scrolls and the tab panel itself has no scrollbar

@e2e exclude launchpad's dialog, covered by launchpad's migration e2e (tasks.md 3.4); in this library the rule is asserted in tests/css/dialogShellScroll.spec.js (no `overflow` on body descendants in the library's dialog styles)

### Requirement: REQ-DG-025 The footer: Cancel, then the primary action, right-aligned

The shell footer MUST be right-aligned (end-aligned in a right-to-left language) and MUST render, in this order: the
`actions` slot's tertiary buttons at the start of the footer, then Cancel as a secondary button, then the primary
action last. Cancel MUST emit `close` and MUST NOT be a text link. The primary MUST carry a verb naming what it does
("Save", "Delete dashboard", "Restore version"), never "OK". A read-only dialog (no primary) MUST end in one secondary
Close. While loading, both buttons MUST be disabled and the primary MUST show a loading icon with an accessible name.

#### Scenario: Cancel and Save
- GIVEN CnAddWidgetModal in edit mode
- WHEN the footer renders
- THEN it reads Cancel, then Save, against the end of the footer

@e2e the widget dialog footer reads Cancel then Save at its end

#### Scenario: A tertiary action goes to the start
- GIVEN CnFormDialog with drafts enabled
- WHEN the footer renders
- THEN Save draft is at the start of the footer and Cancel sits directly before the primary

@e2e exclude button order in one component; asserted in tests/components/CnDialogShell.spec.js

#### Scenario: Loading blocks both buttons
- GIVEN a dialog whose primary was pressed and `loading` is true
- WHEN the footer renders
- THEN Cancel and the primary are disabled and the primary shows a loading icon named "Loading …"

@e2e exclude a prop-driven state; asserted in tests/components/CnDialogShell.spec.js and tests/a11y/CnConfirmDialog.a11y.spec.js (named loading icon)

### Requirement: REQ-DG-026 The danger variant for destructive confirms

`CnDialog` and every dialog that renders through it MUST take `variant` (`"default"` or `"danger"`; `"error"` is read
as `"danger"`). With `danger` the primary MUST be filled with `--cn-dialog-danger` (default `var(--color-error)`) with
white text and MUST name the destructive act ("Delete dashboard", "Remove widget"); Cancel MUST
keep its secondary look and MUST receive the focus when the dialog opens, so Enter on open never destroys anything.
CnConfirmDialog, CnDeleteDialog, CnMassDeleteDialog and CnFilesWidgetDeleteDialog MUST default to `danger` where they
default to `error` today.

#### Scenario: Delete a dashboard
- GIVEN launchpad's delete dashboard confirm (board LpDashboardVerwijderen, being drawn on design-system branch design/launchpad-modals-and-drag) for "Permits team"
- WHEN it opens
- THEN the primary reads "Delete dashboard" in the danger fill, Cancel is secondary and has the focus

@e2e opening the delete dashboard confirm puts the focus on Cancel and shows Delete dashboard in the danger fill

#### Scenario: Discard changes keeps the safe act as the primary
- GIVEN an edited dashboard and the leave-without-saving confirm (board LpWijzigingenWeggooien, alias LpDiscardChanges, on design-system main)
- WHEN it opens to cancel editing
- THEN "Keep editing" is the filled primary and "Discard" is a white button outlined in the danger colour beside it
- AND when it opens on leaving edit mode, "Save" is the filled primary, "Keep editing" is secondary and "Don't save" is outlined in the danger colour
- AND the destructive act is never the primary here: the board draws it this way, and the board is canon (amended 6 Dec 2026 from "Discard changes in the danger fill")

@e2e exclude same variant as the previous scenario on another text; the text is launchpad's and is covered by launchpad's migration e2e (tasks.md 3.4)

#### Scenario: A restore is not a danger
- GIVEN the restore version confirm (board LpVersieTerugzetten, being drawn)
- WHEN it opens
- THEN the primary reads "Restore version" in the default primary fill, because the current version stays in the history

@e2e exclude a default-variant render; asserted in tests/components/CnDialogShell.spec.js, the board check is task 5.2

### Requirement: REQ-DG-027 Every library dialog adopts the shell

CnConfirmDialog and every `Cn*Dialog` and `Cn*Modal` component in the library, and every integration picker and create
dialog (`Cn*Picker`, `Cn*Create`), MUST render through `CnDialog` (directly or by wrapping another `Cn*` dialog) and
MUST NOT mount `NcDialog` or `NcModal` itself, draw its own title or close button, or hide NcDialog's or NcModal's name
with CSS. CnCommandPalette, CnFilePreview and CnWalkthrough are not dialogs with a title and a footer and are exempt.
An app dialog under `src/dialogs/` or `src/modals/` MUST follow the same rule; an exception MUST carry a reason-bearing
`@dialog-shell exclude {reason}` in the component's docblock.

#### Scenario: No library dialog mounts NcDialog itself
- GIVEN the library's `src/` tree
- WHEN the shell check scans every `Cn*Dialog`, `Cn*Modal`, `Cn*Picker` and `Cn*Create` component
- THEN none mounts `NcDialog` or `NcModal` directly, except the three named exemptions

@e2e exclude a source scan, not a browser journey; asserted in tests/build/dialogShellAdoption.spec.js

#### Scenario: An app dialog with its own header is a finding
- GIVEN an app dialog in `src/modals/` that renders `<NcModal>` with its own `h2` and hides `.modal-header__name`
- WHEN the shell check runs on the app
- THEN it reports the file, unless the file carries `@dialog-shell exclude {reason}`

@e2e exclude a gate behaviour; asserted by the gate's own fixture tests in hydra (tasks.md 6.1)

## MODIFIED Requirements

### Requirement: REQ-DG-015 — Accessibility: Focus Trap, ARIA, and Dismissal Prevention During Loading

Every Cn dialog MUST render through the shell of REQ-DG-022, which MUST give the dialog `role="dialog"` and
`aria-modal="true"`, MUST label it with `aria-labelledby` pointing at the visible title `h2` (so the accessible name is
the title only, announced once, never the kicker or the subtitle), MUST trap the focus inside the dialog while it is
open, MUST return the focus to the element that opened it when it closes, and MUST close on Escape. Dialogs MUST prevent
dismissal while loading to avoid interrupting in-progress operations.

#### Scenario: The dialog is labelled by its title
- GIVEN CnConfirmDialog with `kicker="Permits team"` and `name="Remove member"`
- WHEN it renders
- THEN the dialog element has `aria-labelledby` set to the id of the visible `h2` "Remove member"
- AND the accessible name is "Remove member", without "Permits team"
- AND no second, visually hidden heading with the same text is in the accessibility tree

@e2e a screen reader name check: the open dialog's accessible name is its title only

#### Scenario: NcDialog provides focus trap and dialog role
- GIVEN any Cn dialog renders through the shell
- THEN the container underneath the shell (NcDialog, or NcModal per design D2) MUST provide `role="dialog"` and `aria-modal="true"`
- AND focus trapping and focus return MUST be inherited from it, not re-implemented in the shell

@e2e exclude inherited behaviour of the Nextcloud container; asserted in tests/a11y/CnDialogShell.a11y.spec.js (role and aria-modal), the journey is the next scenario

#### Scenario: Focus is trapped and returns to the trigger
- GIVEN a dialog opened from a button
- WHEN the user presses Tab past the last focusable element
- THEN the focus moves to the first focusable element in the dialog
- AND when the dialog closes the focus is back on the button that opened it

@e2e tabbing past the last control wraps inside the dialog and closing returns focus to the trigger

#### Scenario: Escape closes the dialog
- GIVEN an open dialog that is not loading
- WHEN the user presses Escape
- THEN the dialog emits `closing` and closes

@e2e Escape closes an open dialog

#### Scenario: Dialog cannot be closed while loading
- GIVEN `this.loading = true` (confirm has been clicked, waiting for setResult)
- THEN the close button in the header MUST be disabled
- AND clicking the backdrop MUST NOT close the dialog
- AND pressing Escape MUST NOT close the dialog

@e2e exclude timing a pending request in the browser adds nothing over the unit test; asserted in tests/components/CnDialogShell.spec.js (noClose while loading, Escape ignored)

#### Scenario: Mass action dialogs have accessible remove buttons
- GIVEN CnMassDeleteDialog or CnMassCopyDialog shows a list of items
- THEN each remove button MUST have `:aria-label="removeLabel"` (default: `"Remove from list"`)
- AND the remove button MUST be `type="tertiary"` with a `Close` icon

@e2e exclude unchanged from the base spec; asserted in the existing mass dialog unit tests

#### Scenario: Form fields use associated labels and IDs
- GIVEN CnFormDialog renders a textarea or select field
- THEN the `<label>` MUST have `:for="'cn-form-' + field.key"` matching the field's `:id="'cn-form-' + field.key"`
- AND NcTextField components MUST receive `:label` prop which renders an associated label internally
- AND NcCheckboxRadioSwitch MUST have its label text as slot content

@e2e exclude unchanged from the base spec; asserted in the existing CnFormDialog unit tests
