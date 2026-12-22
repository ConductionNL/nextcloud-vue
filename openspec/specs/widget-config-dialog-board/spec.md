# widget-config-dialog-board Specification

## Purpose

TBD - created by archiving change widget-config-dialog-board. Update Purpose after archive.

## Requirements

### Requirement: The widget dialog draws board LpWidgetInstellen

CnAddWidgetModal MUST title its window "Set up widget: {type}" with the type's display name in create and edit
mode, MUST show its `kicker` above the title when one is given, MUST NOT show the type `<select>` when `typeSelect`
is false, MUST show the type's form in a Content section followed by exactly one Appearance section, MUST NOT repeat
a shared control the type's registry entry owns (`ownsTitle`, `ownsBackground`, `ownsIcon`), and MUST label its
submit button Save in both modes.

#### Scenario: A host with its own picker
- GIVEN a host opens the modal with `initialType: 'livetile'`, `typeSelect: false` and `kicker: 'Managementinformatie'`
- THEN no type `<select>` is rendered
- AND the title reads "Set up widget: Live data" with "Managementinformatie" above it
- AND the footer offers Cancel and Save

#### Scenario: Edit mode keeps the title
- GIVEN the modal edits an image widget
- THEN its title reads "Set up widget: Image" and its submit button reads Save

#### Scenario: One Appearance section
- GIVEN a type whose registry entry declares `ownsBackground` and `ownsIcon`
- THEN the Appearance section shows no Background and no Icon control
- AND the window holds one Content and one Appearance section, in that order

### Requirement: The widget dialog uses the dialog shell, the board's Appearance order and a Preview

CnAddWidgetModal MUST render in the `CnDialog` shell, so its kicker, title and close button sit on the shell header
line. Its Appearance section MUST show Title and Colour first, then Icon, then the Show title switch, with no second
title field. When the active type's registry entry sets `preview: true`, the modal MUST add a Preview section after
Appearance that draws the type's renderer with the current content and `preview` set. Every widget form the modal
hosts MUST expose `validate()`.

#### Scenario: The header closes the window
- GIVEN the modal is open
- WHEN the user presses the close button on the title line
- THEN the modal emits `close`

#### Scenario: A type with a preview
- GIVEN a type whose registry entry sets `preview: true`
- THEN the window holds Content, Appearance and Preview, in that order

#### Scenario: A countdown needs its date property
- GIVEN the countdown form has no date property
- THEN its `validate()` returns one error and Save stays disabled

### Requirement: Every Appearance field has its label above its control

The Appearance fields of CnAddWidgetModal (Title, Color, Icon) MUST draw their label above their control, all in one
label style (board LpConfigureWidget: 14 px, weight 600, 6 px above the control), and a row of two fields MUST start
both labels and both controls on one line (nextcloud-vue#2815). For a type whose registry entry sets `formHasIcon`
(its own form has an icon, such as the number's), the Appearance icon MUST be labelled "Card icon" and the form's own
"Number icon" (#3226). A colour field in a widget form MUST use the same control as Appearance's Color: swatch, clear
and the value, or "Default" when empty (#3236). Two fields side by side in a widget form MUST end on one line: a text
field next to a select carries the select's 4 px bottom margin (#3223, #3242).

#### Scenario: Title and Color on one row
- GIVEN the window is wider than 720 px
- THEN the Title and Color labels sit at the same height in the same size and weight, the controls on one line below
