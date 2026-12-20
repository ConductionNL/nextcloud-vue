# Delta: lpvandaag-start-page

## ADDED Requirements

### Requirement: The app tiles read the navigation the page carries

On a signed-in page the apps a person can open SHALL be read from the
navigation Nextcloud puts in the page (initial state `core/apps`), without a
request. On a public or guest page, or when the page carries no navigation,
they SHALL be read from `core/navigation/apps` as before.

#### Scenario: App tiles on a signed-in board

- **GIVEN** a signed-in page whose initial state `core/apps` lists the reader's apps
- **WHEN** a board with app tiles loads
- **THEN** the tiles show those apps and no `core/navigation/apps` request is sent

#### Scenario: App tiles on a public page

- **GIVEN** a public page (its `core/apps` holds only the current app)
- **WHEN** a board with app tiles loads
- **THEN** the apps are read from `core/navigation/apps`
