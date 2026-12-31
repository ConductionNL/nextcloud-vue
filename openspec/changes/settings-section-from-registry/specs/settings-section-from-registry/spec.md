## ADDED Requirements

### Requirement: A settings section component resolves from the app registry

CnSettingsPage SHALL resolve a section's `component` and a `component` widget's `componentName` from the custom-component map first and, when the name is not there, from the app's v2 registry entry's `component`.

#### Scenario: A section component resolves from the registry
- **GIVEN** an app that passes only `registry` to CnAppRoot, with an entry `PosCustomerSettingsSection: { kind: 'section', component }`
- **WHEN** a `type: "settings"` page declares a section `{ component: "PosCustomerSettingsSection" }`
- **THEN** CnSettingsPage mounts that component as the section body

#### Scenario: The legacy map still wins
- **GIVEN** the same name in `customComponents` and in the registry
- **WHEN** the section resolves
- **THEN** the `customComponents` entry is used

#### Scenario: A component widget resolves the same way
- **GIVEN** a section `widgets: [{ type: "component", componentName: "<registry name>" }]`
- **WHEN** it renders
- **THEN** the registry entry's component is mounted
