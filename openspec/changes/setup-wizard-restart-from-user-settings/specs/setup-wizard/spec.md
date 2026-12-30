## ADDED Requirements

### Requirement: An admin can run the setup wizard again from the user settings

CnAppRoot SHALL draw a setup-wizard section in its user-settings modal when the
current user is an admin and the manifest declares enabled setup steps. Its
button SHALL close the modal and open the setup wizard at its own start, also
after the setup was finished or dismissed. Reopening SHALL NOT write anything by
itself: steps the server reports done SHALL show as done. A user who is not an
admin, or an app without setup steps, SHALL NOT see the section.

#### Scenario: An admin reopens the wizard to load example data

- **GIVEN** an app whose manifest declares setup steps, all done
- **WHEN** an admin opens the app's settings from the user menu and chooses "Run the setup wizard again"
- **THEN** the settings modal closes
- **AND** the setup wizard opens at its first step with the done steps marked done

#### Scenario: A user who is not an admin

- **GIVEN** an app whose manifest declares setup steps
- **WHEN** a user who is not an admin opens the app's settings
- **THEN** the modal has no setup-wizard section
