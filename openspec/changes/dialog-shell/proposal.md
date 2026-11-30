---
kind: code
depends_on: []
chain: []
---

# Proposal: dialog-shell

## Why

Ruben's decision of 29 Nov 2026 (after the audits of page-specific shell overrides and of shell differences per page):
every Conduction dialog has one shell, drawn by nextcloud-vue, and the per-dialog headers in the apps go. The spec is
written in nextcloud-vue first; launchpad and the fleet follow.

Today a dialog looks different depending on who drew it:

| | board look `CnDialog` | Nextcloud look `CnDialog` | launchpad's own modals |
|---|---|---|---|
| context line | eyebrow, 13 px / 700, uppercase, primary tone | none | kicker, 13 px / 600, muted (`.launchpad-modal__kicker`) |
| title | 20 px / 700, left | NcDialog's centred name | an h2 in the body, 20 px / 700, left; NcDialog's own name hidden with CSS |
| close | round 36 px button in the header row | NcDialog's corner button | NcModal's corner button, outside the title row |
| footer | Cancel then primary, right | whatever the caller puts in `#actions` | per dialog |
| accessible name | NcDialog's hidden heading, visible title `aria-hidden` | NcDialog's heading | NcModal's `name` |

The canon is the board family the launchpad review keeps returning to: LpWidgetKiezen, LpWidgetInstellen and
LpDashboardInstellingen, which launchpad's `DashboardConfigModal` (with `.launchpad-modal__kicker` and
`.launchpad-modal__title` in `src/styles/modals.css`) already matches. Every other board dialog draws the same anatomy
(opencatalogi/OcPublicatieVerwijderen: the 13 px / 600 muted kicker "Publicaties" over "Publicatie verwijderen"), so the
uppercase primary-tone eyebrow of `screens-dialog-parity` is the one that drifts from the boards.

In nextcloud-vue, 29 of the 62 `Cn*Dialog` and `Cn*Modal` components render through `CnDialog` and 4 wrap another
`Cn*` dialog; the other 29 mount `NcDialog` themselves (all nine `CnEdit*Modal`, the six flow modals,
`CnAddWidgetModal`, `CnWriteConfirmDialog` and others, listed in design.md), so they cannot follow one shell. In launchpad, 13 dialogs mount `NcDialog` and 14
mount `NcModal`, and five of those draw their own kicker and title.

## What changes

`dialog-system` (REQ-DG-022 to REQ-DG-027 added, REQ-DG-015 modified):

- **One shell.** `CnDialog` is the shell every Conduction dialog renders through, in both looks: a header, a body and a
  footer, with slots for each (REQ-DG-022).
- **Header.** An optional kicker above a left-aligned title, the close button at the top right on the title's line
  (REQ-DG-023). The kicker is 13 px / 600 in the muted text colour, in sentence case, as the boards draw it. `kicker` is
  the prop; `eyebrow` stays as an alias so no caller breaks.
- **Body.** The body is the dialog's one scroll area; header and footer stay in view, and nothing inside the body adds a
  scroll area of its own unless a board draws a fixed-height list (REQ-DG-024).
- **Footer.** Optional tertiary actions at the start, then Cancel as a secondary button and the primary action last,
  right-aligned (REQ-DG-025).
- **Danger variant.** `variant="danger"` makes the primary a filled danger button for destructive confirms; Cancel keeps
  the focus when the dialog opens (REQ-DG-026).
- **Adoption.** `CnConfirmDialog` and every `Cn*Dialog` and `Cn*Modal` in the library render through the shell; a
  dialog that draws its own header or mounts `NcDialog` or `NcModal` directly is a finding (REQ-DG-027).
- **Accessibility.** The dialog is labelled by its visible title through `aria-labelledby`, focus is trapped while it is
  open and returns to the trigger when it closes, and Escape closes it unless it is loading (REQ-DG-015 modified).

## Reference boards

- launchpad/LpWidgetKiezen: https://identity.conduction.nl/screens/board?id=launchpad/LpWidgetKiezen
- launchpad/LpWidgetInstellen: https://identity.conduction.nl/screens/board?id=launchpad/LpWidgetInstellen
- launchpad/LpDashboardInstellingen: https://identity.conduction.nl/screens/board?id=launchpad/LpDashboardInstellingen
- opencatalogi/OcPublicatieVerwijderen (destructive confirm):
  https://identity.conduction.nl/screens/board?id=opencatalogi/OcPublicatieVerwijderen
- Being drawn on design-system branch `design/launchpad-modals-and-drag` (not on main yet): LpWijzigingenWeggooien
  (discard changes), LpWidgetVerwijderen (remove widget), LpDashboardVerwijderen (delete dashboard) and
  LpVersieTerugzetten (restore version). The confirm and danger scenarios name them; the pixel check against them waits
  until they are on design-system main.

## Builds on

- `openspec/specs/dialog-system` REQ-DG-001 to REQ-DG-021: the two-phase pattern, `setResult`, the label props and the
  loading guard stay.
- `screens-dialog-parity` (not archived): the board look, the four widths, the frame and the footer order stay. This
  change replaces its eyebrow type rule (13 px / 700, uppercase, primary tone) with the boards' kicker (13 px / 600,
  muted, sentence case) and makes the header anatomy hold in the Nextcloud look too.
- `widget-config-dialog-board`: `CnAddWidgetModal`'s `kicker` prop is the same kicker; the modal moves onto the shell.

## Affected consumers

Every app that opens a `Cn*` dialog: OpenRegister, OpenCatalogi, Dossiq, Pipelinq, Launchpad and the rest of the fleet.
Launchpad migrates first (its 13 `NcDialog` and 14 `NcModal` dialogs, and the per-dialog headers in
`src/styles/modals.css`); the fleet follows app by app (tasks.md section 4).

## Backward compatibility

- Props are additive and default to today's behaviour, except the header anatomy in the Nextcloud look: a `Cn*` dialog
  there moves from NcDialog's centred title to the left-aligned title with the close button in line. That is the
  decision, not a side effect, and it ships as a minor version with a changelog line.
- `eyebrow` keeps working as an alias of `kicker`. `variant="error"` keeps working and means the same as `danger`.
- `CnDialogActions` stays exported; it becomes the shell's footer and keeps its props.

## Theming

Nextcloud variables only. The kicker reads `--color-text-maxcontrast`, the footer rule `--color-border`, the danger fill
`--cn-dialog-danger` (default `var(--color-error)`), so thematiq can set the board's #a30000 without the library naming
an nldesign token.

## Out of scope

- The width roles and the dimmed page (`screens-dialog-parity`).
- What each dialog says: its own requirements keep their texts.
- `CnCommandPalette`, `CnFilePreview` and `CnWalkthrough`: a command palette, a file viewer and a guided tour are not
  dialogs with a title and a footer; they keep their own chrome (REQ-DG-027 names them as the exceptions).
