# Delta: widget-config-dialog-board

## ADDED Requirements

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
