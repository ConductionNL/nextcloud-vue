# user-settings-board-dialog Specification

## Purpose

Draw the user settings dialog as the board draws it, without taking the sections away from the app.

## Requirements

### Requirement: The user settings dialog takes the board look

Under the board look CnAppRoot SHALL draw the user settings in CnUserSettingsDialog: the eyebrow ("Your account"
unless `userSettingsEyebrow` is set), the title, the subtitle ("Only for you. Colleagues keep their own settings."
unless `userSettingsSubtitle` is set), a navigation that lists every registered NcAppSettingsSection in its order with
its icon and marks one current (`aria-current="true"`), and a footer with "Changes are saved straight away · <app>"
and a Close button that closes the dialog. In the Nextcloud look CnAppRoot SHALL keep NcAppSettingsDialog.

#### Scenario: Sections in the navigation

- **GIVEN** the board look and two app sections, "Email and calendar" (order 1) and "Availability" (order 2)
- **WHEN** the dialog opens
- **THEN** the navigation lists "Email and calendar" then "Availability", the first current, and a click moves the mark

#### Scenario: The Nextcloud look is unchanged

- **GIVEN** no look
- **WHEN** the dialog opens
- **THEN** CnAppRoot draws NcAppSettingsDialog

### Requirement: The board user settings navigation can list Nextcloud's own sections first

With `nextcloudLinks` (`[{ label, section? | href?, icon? }]`) the board user settings dialog SHALL list those entries
first as links (`section` opens `/settings/user/<section>`), then an entry named after the app, then the app's
registered sections under it. An entry without a label or a target SHALL be skipped. Without `nextcloudLinks` the
navigation SHALL list the sections as before.

#### Scenario: Dossiq's personal settings

- **GIVEN** links Personal info (section personal-info) and Privacy (href /settings/user/privacy), and the app Dossiq with one section
- **WHEN** the dialog opens
- **THEN** the navigation lists Personal info and Privacy as links, then "Dossiq", with the section under it marked current

### Requirement: A section icon stands before its heading

A section's `#icon` SHALL also render before the section's heading, hidden from assistive tech, and again after the
section is renamed.

#### Scenario: Heading icon

- **GIVEN** a section "Case types in my menu" with an icon
- **WHEN** the dialog opens
- **THEN** the icon stands in the navigation entry and before the heading

### Requirement: The board user settings dialog shows one section at a time

The board user settings dialog SHALL show only the section of the current navigation entry and keep the other
sections mounted but hidden. Picking another entry SHALL show its section, move focus to that section's heading and
mark the entry `aria-current="true"`. What a reader typed in a hidden section SHALL still be there when it is shown
again.

#### Scenario: Switch to Notifications

- **GIVEN** the sections "Case types in my menu" and "Notifications", the first shown, with text typed in it
- **WHEN** the reader picks "Notifications"
- **THEN** only Notifications shows, focus is on its heading, its entry is current, and the typed text is still in the first section
