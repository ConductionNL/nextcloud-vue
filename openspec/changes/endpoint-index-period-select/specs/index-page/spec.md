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

### Requirement: A reference filter loads its options from an endpoint
A `reference` filter whose `optionsSource` names a `url` SHALL load its options from that endpoint, reading the list at `rowsPath` when given.

#### Scenario: Options come from the endpoint
- **GIVEN** a reference filter with `optionsSource.url` and `rowsPath`
- **WHEN** the sidebar loads
- **THEN** the options are the rows at `rowsPath`, labelled by `labelField`

#### Scenario: The endpoint fails
- **GIVEN** the options request fails
- **WHEN** the sidebar loads
- **THEN** the picker is empty
