## ADDED Requirements

### Requirement: A settings section loads and saves through an app endpoint
A settings section with `endpoint: { load, save }` SHALL read its fields from `load` and save them to `save`.

#### Scenario: Load and save through the endpoint
- **GIVEN** a section with `endpoint: { load, save }`
- **WHEN** the page opens and the user saves
- **THEN** the fields load from and save to that endpoint

### Requirement: An action can reveal a secret once
An action with `reveal: "once"` SHALL show the secret its endpoint returns once, with a copy button, and SHALL NOT keep it in the page state after it is hidden.

#### Scenario: Reveal once
- **GIVEN** an action `reveal: "once"` on an endpoint that returns a secret
- **WHEN** the user runs it
- **THEN** the secret shows once with a copy button and is not kept in the page state afterwards

### Requirement: A switch field posts the choice and tells the app
A field with `onChange: "switch"` SHALL POST the chosen value and emit an app-wide scope event.

#### Scenario: Switch
- **GIVEN** a select field with `"onChange": "switch"`
- **WHEN** the user switches
- **THEN** the switch is POSTed and an app-wide scope event is emitted
