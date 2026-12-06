## MODIFIED Requirements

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
