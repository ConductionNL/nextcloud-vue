## ADDED Requirements

### Requirement: An endpoint path reads the active administration
An endpoint index source whose url names a path token that the page and its `sourceConfig` leave open SHALL fill it from the workspace or app config, and SHALL reload from the first page when that value changes.

#### Scenario: The token is filled from the workspace
- **GIVEN** an endpoint source with url `/api/administrations/{administrationId}/report` and a workspace carrying `activeAdministrationId`
- **WHEN** the page loads
- **THEN** the request path holds that administration id

#### Scenario: The administration changes
- **GIVEN** the page has loaded
- **WHEN** the switcher writes another administration id
- **THEN** the list reloads from page 1 with the new path
