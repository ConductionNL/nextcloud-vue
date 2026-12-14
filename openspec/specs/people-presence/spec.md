# people-presence Specification

## Purpose

TBD - created by archiving change people-presence-in-header. Update Purpose after archive.

## Requirements

### Requirement: The presence count can go to the card header

CnPeopleWidget SHALL, when `content.presenceSummaryPlacement` is `header`, not draw the presence line and emit it as a
`header` event `{ note }`. Without it the line SHALL stay over the list and no `header` event SHALL be emitted.

#### Scenario: Count in the header

- **GIVEN** `presenceSummary: true` and `presenceSummaryPlacement: 'header'`, 2 of 3 people present
- **WHEN** the statuses load
- **THEN** no presence line shows over the list
- **AND** the widget emits `header` with note "2 of 3 present"

#### Scenario: Default unchanged

- **GIVEN** `presenceSummary: true` only
- **WHEN** the widget renders
- **THEN** "2 of 3 present" shows over the list and no `header` event is emitted

### Requirement: the people widget can show presence

With `showFields.status: true` the people widget MUST show, on each card and list row, the person's Nextcloud user status: their status message (after its emoji, when set) when they have one, else the status in words (Present, Away, Do not disturb, Offline). A person without a status MUST read as offline. When the statuses cannot be read, everyone MUST read as offline and the list MUST still show. Without the switch the widget MUST NOT read any status. When the user_status list answers nothing (Nextcloud does so whenever user enumeration is off or limited), the widget MUST read the status of each listed person one by one, at most 100 people; when the list answers anything, it MUST NOT read any status one by one.

#### Scenario: a colleague working from home
- GIVEN Petra is online with the message "Thuis" and the emoji 🏠
- THEN her row ends in "🏠 Thuis"

#### Scenario: a colleague without a status
- GIVEN Thomas has no status record
- THEN his row ends in "Offline" in the muted colour

#### Scenario: user enumeration limited to the reader's groups
- GIVEN user enumeration is limited to groups, so the status list answers nothing
- AND Sanne has the message "Aanwezig, balie 2" and Petra "Thuis" with 🏠
- THEN their rows read "Aanwezig, balie 2" and "🏠 Thuis", Thomas reads "Offline"
- AND the line over the list reads "2 of 3 present"

### Requirement: the people widget can count who is present

With `presenceSummary: true` the people widget MUST show "{present} of {total} present" over the list, where present counts the listed people whose status is online, away or do not disturb, and total is everyone in the list.

#### Scenario: two of three in
- GIVEN Sanne and Petra are online and Thomas is offline
- THEN the line reads "2 of 3 present"
