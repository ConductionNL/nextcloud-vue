# notification-matrix Specification

## Purpose

TBD - created by archiving change notification-matrix-board-grid. Update Purpose after archive.

## Requirements

### Requirement: the notification matrix draws the board's grid in the board look

In the board look, CnNotificationMatrix MUST draw the event and channel headers without the per-channel controls and a centred checkbox per cell. It MUST offer the per-channel bundling, bundling time and test send, and an unusable channel's reason, in a disclosure below the grid. Each cell's source line MUST stay available to assistive technology through the checkbox's description, and MUST stay visible for a locked cell. The Nextcloud look MUST be unchanged.

#### Scenario: personal notification settings in the board look
- GIVEN the matrix with channels "In Nextcloud" and "Per e-mail" in the board look
- THEN the channel headers hold only the channel names
- AND the bundling select, time and test send for each channel sit in the disclosure below the grid

#### Scenario: a cell an administrator forced
- GIVEN a forced cell in the board look
- THEN its checkbox is disabled and its reason is visible beside it

#### Scenario: the Nextcloud look
- GIVEN the matrix in the Nextcloud look
- THEN the channel headers hold the bundling select and the test send, as before

### Requirement: An event's default can differ per channel

CnNotificationMatrix SHALL read an event's `appDefault` as the default for every channel when it is a boolean, and as each channel's own default when it is an object keyed by channel id.

#### Scenario: Opt-in e-mail
- GIVEN appDefault { nc-notification: true, email: false } and no value set
- THEN the In Nextcloud cell is checked and the e-mail cell is not

### Requirement: A board matrix group row is a compact label line

In the board look the group header cell SHALL have no padding, and the group button SHALL be a block with 14px padding above and 4px below, no side padding, and no minimum height or margin.

#### Scenario: Meldingen
- GIVEN the user settings dialog in the board look
- WHEN the notification matrix lists the groups "Lead" and "Ticket"
- THEN each group row is about 34px high, its name 13px/600 in the muted ink
- AND clicking the name still folds the group

### Requirement: The board matrix draws Nextcloud's checkbox

In the board look a matrix cell's checkbox SHALL be drawn as Nextcloud's 20px checkbox icon, in the primary colour when checked and the max-contrast tone when not, with a visible focus outline.

#### Scenario: Meldingen
- THEN a checked cell shows the checkbox-marked icon in the primary colour

#### Scenario: The board look's native checkbox ground does not hide it
- GIVEN the board look grounds a native checkbox transparent at 18px
- THEN a matrix cell's checkbox keeps its own 20px icon in its own colour, checked or not

### Requirement: A board matrix row is 42px

In the board look the channel checkbox SHALL be a block box centred in its cell with a 1px top margin.

#### Scenario: Meldingen
- THEN each event row is 42px high
