## MODIFIED Requirements

### Requirement: REQ-SETUP-NV-010 — CnSetupWizard Renders Built-In Step Types

`CnSetupWizard` SHALL wrap `CnWizardDialog` and render each `manifest.setup` step by
its `type`: `info` (note card), `config-fields` (`fieldsFromSchema` fields saved via
the app settings POST), `choice` (`NcSelect`, or `CnChoiceCards` when the step
declares `display: "cards"`, persisting to its `configKey`),
`run-action` (POST `/apps/{appId}/api/setup/action/{action}` then show success/error),
`summary` (recap + optional health card), and `component` (app-registered component
or `#step-<id>` slot). It SHALL NOT write OpenRegister objects directly.

#### Scenario: A run-action step calls the server, never the object API

- **GIVEN** a `run-action` step with `action: seed`
- **WHEN** the user runs it
- **THEN** `CnSetupWizard` SHALL `POST /apps/{appId}/api/setup/action/seed`
- **AND** SHALL display the returned success/error result
- **AND** SHALL NOT call `/apps/openregister/api/objects` from the browser

#### Scenario: A config-fields step reuses the admin settings fields

- **GIVEN** a `config-fields` step with a JSON Schema
- **WHEN** rendered
- **THEN** it SHALL build inputs via `fieldsFromSchema` (the same field components the admin pages use)
- **AND** "Save & continue" SHALL persist via the app settings endpoint before advancing

#### Scenario: A choice step renders in the shape it declares

- **GIVEN** two `choice` steps, one with `display: "cards"` and one without
- **WHEN** both render
- **THEN** the first SHALL show a card grid and the second a dropdown
