## ADDED Requirements

### Requirement: Nextcloud presence survives limited user enumeration

Every reader of Nextcloud user statuses in the library (the `team-workload` widget and the `users` index source, besides the people widget) MUST, when the user_status list answers nothing, read the status of each listed person one by one, at most 100 people. When the list answers anything, it MUST NOT read any status one by one. When the list read itself fails, it MUST NOT read any status one by one. A person without a status reads as before (absent / no line).

#### Scenario: team workload with enumeration limited to groups
- GIVEN user enumeration is limited to groups, so the status list answers nothing
- AND Pieter is online, Fatma away, Lars in a meeting and Tim has no status
- THEN the team workload widget reads "Available", "Away" and "Absent today" for Pieter, Fatma and Tim
- AND its header note reads "3 of 4 present"

#### Scenario: a group's members with enumeration limited
- GIVEN the status list answers nothing
- AND Jamal has the message "Buiten" and Lars is online
- THEN the members' "today" column reads "Buiten" and "Present"
