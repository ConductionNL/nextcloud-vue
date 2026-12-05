# The widget dialog draws board LpWidgetInstellen

## Why
launchpad's change `widget-config-dialog-board` (REQ-WDG-010, merged 29 Nov 2026) makes the configure window follow
board LpWidgetInstellen: the type is chosen in the widget picker, the window is titled with that type and shows the
dashboard's name above it, its body is one Content and one Appearance section, and the footer reads Cancel / Save.
The window is CnAddWidgetModal, so the chrome is library work and every app gets the board's window.

## What changes
- `typeSelect` prop (default true): a host with its own picker passes false and the type `<select>` never shows.
  Hosts without a picker keep the select (D1 of the launchpad design).
- `kicker` prop: a short line above the title (launchpad passes the dashboard name).
- Title "Set up widget: {type}" in create and edit mode ("Add Widget" only while no type is known); the dialog's own
  centred heading stays as the accessible name and is hidden visually.
- The type's form sits in a "Content" section; the shared controls in one "Appearance" section. A registry entry
  that declares `ownsBackground` or `ownsIcon` (as `ownsTitle` already did) suppresses that shared control.
- Appearance fields sit two per row from a 720 px browser window (the dialog is 640 px wide, as the board draws it); a `--full` field spans both.
- The submit button reads Save in both modes.
