# cn-setup-wizard Specification

## Purpose
TBD - created by archiving change cn-setup-wizard. Update Purpose after archive.

## Requirements

### Requirement: REQ-SETUP-NV-010 — CnSetupWizard Renders Built-In Step Types

`CnSetupWizard` SHALL wrap `CnWizardDialog` and render each `manifest.setup` step by
its `type`: `info` (note card), `config-fields` (`fieldsFromSchema` fields saved via
the app settings POST), `choice` (`NcSelect` persisting to its `configKey`),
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

### Requirement: REQ-SETUP-NV-011 — useSetupStatus Reports Required/Optional Unmet

`useSetupStatus(appId, manifest)` SHALL fetch `GET /apps/{appId}/api/setup/status`,
cross-reference `manifest.setup.steps[].required`, and return
`{ steps, requiredUnmet, optionalUnmet, completed, loading, refresh }`, with
`completed` honouring `manifest.setup.version` vs the returned `version`.

#### Scenario: Required-unmet is derived from status + manifest

- **GIVEN** status reports a required step `done:false`
- **WHEN** `useSetupStatus` resolves
- **THEN** that step SHALL appear in `requiredUnmet` and `completed` SHALL be false

### Requirement: REQ-SETUP-NV-012 — CnAppRoot Gates On Required-Unmet

`CnAppRoot` SHALL add a `setup` phase after the dependency-check phase: when
`manifest.setup.enabled` and `requiredUnmet.length > 0`, it SHALL render
`CnSetupWizard` in place of the shell (overridable via a `#setup` slot); when only
`optionalUnmet`, it SHALL render the shell and auto-open the wizard once
(dismissible).

#### Scenario: Required-unmet gates the shell

- **GIVEN** an app whose manifest has a required setup step that is unmet
- **WHEN** `CnAppRoot` boots past dependency-check
- **THEN** it SHALL show `CnSetupWizard` and SHALL NOT render the app shell/navigation

#### Scenario: Optional-only does not gate

- **GIVEN** all required steps are met but an optional step is unmet
- **WHEN** `CnAppRoot` boots
- **THEN** it SHALL render the shell
- **AND** SHALL auto-open the wizard once (dismissible, re-openable from the admin page)

### Requirement: REQ-SETUP-NV-013 — Both Modals Are Reachable From The Admin Page

`CnAdminSettingsShell` SHALL provide `showSetup` and `showHelp` actions that open
`CnSetupWizard` and `CnSuggestFeatureModal` respectively, so both are reachable from
the admin settings page (not the personal settings page).

#### Scenario: Admin opens setup and help from the admin page

- **GIVEN** an admin on the app's admin settings page
- **WHEN** they click "Run setup wizard" / "Help us"
- **THEN** `CnSetupWizard` / `CnSuggestFeatureModal` SHALL open from that page

### Requirement: A step whose required apps are absent is not applicable

A setup step MAY declare `requires: [appId, ...]`. While any listed app is not
installed and enabled, the step SHALL be not applicable everywhere the library
computes setup state. A not-applicable step SHALL be neither met nor unmet: it
SHALL NOT appear in `requiredUnmet`, `optionalUnmet` or `optionalUnmetReported`,
and it SHALL appear in `notApplicable`. This SHALL hold for a step marked
`required: true` as well.

App status SHALL be resolved the way `CnSetupWizard`'s dependency gate resolves
it: the `dependency_statuses` initial state first, then `useAppStatus`.

#### Scenario: An optional step with an absent app does not reopen the wizard

- **GIVEN** a manifest whose optional step `link-invoices` declares `requires: ["shillinq"]`
- **AND** shillinq is not installed
- **AND** the server reports `link-invoices` as `{ done: false }`
- **WHEN** `CnAppRoot` loads the setup status
- **THEN** `optionalUnmet` SHALL NOT contain `link-invoices`
- **AND** `CnAppRoot` SHALL NOT open the non-gating setup wizard

#### Scenario: A required step with an absent app does not gate the app

- **GIVEN** a manifest whose required step `link-ledger` declares `requires: ["shillinq"]`
- **AND** shillinq is not installed
- **WHEN** `CnAppRoot` loads the setup status
- **THEN** `requiredUnmet` SHALL NOT contain `link-ledger`
- **AND** `CnAppRoot` SHALL render the shell, not the setup gate
- **AND** `CnSetupWizard` SHALL neither offer the step nor wait for it

#### Scenario: The step counts again once the app is there

- **GIVEN** the same manifest
- **AND** shillinq is installed and enabled
- **WHEN** the setup status loads
- **THEN** an undone `link-invoices` SHALL be in `optionalUnmet`
- **AND** an undone `link-ledger` SHALL be in `requiredUnmet`

#### Scenario: The server's app status wins

- **GIVEN** the app injects `dependency_statuses` with shillinq installed but disabled
- **AND** the browser lists shillinq among the enabled apps
- **WHEN** the setup status loads
- **THEN** steps that require shillinq SHALL be not applicable

### Requirement: A page may carry the setup status

`useSetupStatus(appId, manifest)` SHALL start at most one read of
`GET /apps/{appId}/api/setup/status` per app and page, however many callers
ask while that read runs; an explicit `refresh()` still reads again. When the
page carries `setup_status` in the app's initial state, the composable SHALL
take that value and make no request: a document is the status, and
`{ forbidden: true }` means the caller may not read setup state (as a 401/403
answer does). Without the key the composable SHALL read the endpoint as before.

#### Scenario: Two callers during the first read share it

- **GIVEN** a manifest with setup steps and no `setup_status` on the page
- **WHEN** useSetupStatus is called twice before the first read answers
- **THEN** the endpoint is asked once

#### Scenario: The page carries the status

- **GIVEN** the page carries `setup_status` `{ completed: true, steps: { region: { done: true } } }`
- **WHEN** useSetupStatus is called
- **THEN** no request is made, `loading` is false and no required step is unmet

#### Scenario: The page says the caller may not read it

- **GIVEN** the page carries `setup_status` `{ forbidden: true }`
- **WHEN** useSetupStatus is called
- **THEN** no request is made, `forbidden` is true and `completed` is true
