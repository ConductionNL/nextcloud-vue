## ADDED Requirements

### Requirement: the people widget can show presence

With `showFields.status: true` the people widget MUST show, on each card and list row, the person's Nextcloud user status: their status message (after its emoji, when set) when they have one, else the status in words (Present, Away, Do not disturb, Offline). A person without a status MUST read as offline. When the statuses cannot be read, everyone MUST read as offline and the list MUST still show. Without the switch the widget MUST NOT read any status.

#### Scenario: a colleague working from home
- GIVEN Petra is online with the message "Thuis" and the emoji 🏠
- THEN her row ends in "🏠 Thuis"

#### Scenario: a colleague without a status
- GIVEN Thomas has no status record
- THEN his row ends in "Offline" in the muted colour

### Requirement: the people widget can count who is present

With `presenceSummary: true` the people widget MUST show "{present} of {total} present" over the list, where present counts the listed people whose status is online, away or do not disturb, and total is everyone in the list.

#### Scenario: two of three in
- GIVEN Sanne and Petra are online and Thomas is offline
- THEN the line reads "2 of 3 present"
