# cn-setup-wizard Specification

## Purpose
TBD - created by archiving change cn-setup-wizard. Update Purpose after archive.

## Requirements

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

### Requirement: A dataset card loads itself

A `choice` step with `display: "cards"` MAY declare `loadAction`, an action id.
When it does, the step is a dataset step: its cards SHALL be checkboxes, so
several datasets can be picked, with the `none` card as the way to skip.
Checking a dataset SHALL uncheck `none`, and checking `none` SHALL clear the
datasets. The cards SHALL carry no Load button of their own.

While a checked dataset has not loaded successfully, the footer SHALL show a
primary Load button in the place of Next, so the reader cannot go on without
the data they picked. Load SHALL load every such dataset, one after the other,
each with `POST /apps/{appId}/api/setup/action/{loadAction}` and body
`{ dataset: <value> }`. While a dataset loads, its card SHALL show progress;
when it settles, the card SHALL show the server's message, styled as success
or error. A failed dataset SHALL keep its error and stay pending, so Load stays
available for a retry. Once every checked dataset loaded, and while nothing or
only `none` is checked, the footer SHALL show Next.

A dataset step the manifest does not declare `multiple` SHALL store the checked
values in its `configKey` as one comma-separated string, so a single pick is
stored as before.

A step without `loadAction` SHALL render exactly as before, and a following
`run-action` step SHALL keep working unchanged.

#### Scenario: The datasets are checkboxes and the cards have no Load button

- **GIVEN** a cards choice step with `loadAction: "load-demo-data"` and options `none` and `demo`
- **WHEN** the step renders
- **THEN** both cards SHALL be checkboxes
- **AND** no card SHALL show a Load button

#### Scenario: Load takes Next's place while a checked dataset is not loaded

- **GIVEN** the same step with `demo` checked and not loaded
- **THEN** the footer SHALL show a primary Load button and no Next button
- **WHEN** the user clicks Load
- **THEN** the wizard SHALL `POST /apps/{appId}/api/setup/action/load-demo-data` with `{ dataset: "demo" }`
- **AND** the `demo` card SHALL show progress until the request settles, then the server's message
- **AND** after a successful load the footer SHALL show Next again

#### Scenario: None is exclusive

- **GIVEN** a dataset step with options `none`, `demo` and `crm`
- **WHEN** the user checks `none` and then `demo`
- **THEN** only `demo` SHALL be checked
- **WHEN** the user then checks `none`
- **THEN** only `none` SHALL be checked

#### Scenario: Picking None still records the choice

- **GIVEN** the same step
- **WHEN** the user picks `none` and clicks Next
- **THEN** the wizard SHALL `POST /api/setup/config` with the step's `configKey` set to `none`
- **AND** SHALL NOT post the load action

### Requirement: The wizard checks dependencies before any step

`CnSetupWizard` SHALL resolve the app's dependencies (its `dependencies` prop,
or the injected manifest's `dependencies`) before it shows a step. While a
required dependency is missing or disabled, the wizard SHALL show the list of
dependencies, with install and enable actions for an admin, instead of the
steps. Next SHALL be disabled and no step action SHALL run.

A missing optional dependency SHALL NOT block. The first step SHALL list it as
optional and not installed.

A step MAY declare `requires: [appId, ...]`. When any listed app is absent,
the wizard SHALL skip that step and the summary SHALL show it as skipped,
naming the missing apps. Apps SHOULD NOT mark such a step `required`.

#### Scenario: A missing required app replaces the steps

- **GIVEN** a manifest with dependency `openregister` (required) that is not installed
- **WHEN** the wizard opens
- **THEN** it SHALL show `openregister` as missing
- **AND** SHALL NOT show any setup step
- **AND** Next SHALL be disabled

#### Scenario: A missing optional app does not block

- **GIVEN** a dependency `{ id: "forms", required: false }` that is not installed
- **WHEN** the wizard opens
- **THEN** it SHALL show the setup steps
- **AND** the first step SHALL list Forms as optional and not installed

#### Scenario: A step that needs an absent app is skipped

- **GIVEN** a step with `requires: ["shillinq"]` and shillinq is not installed
- **WHEN** the wizard opens
- **THEN** the step SHALL NOT be offered
- **AND** the summary SHALL show it as skipped because shillinq is missing

### Requirement: An admin action card runs one server action

The library SHALL export `CnAdminActionCard`: a card with a title, an
explanation and one button. Clicking the button SHALL `POST` the configured
app action, show a spinner while it runs, and then show the result message as
success or error. It SHALL emit `result` with `{ success, message, data }`.
Provisioning actions such as register repair SHALL live in this card on the
admin screen, never in the setup wizard.

#### Scenario: The admin repairs the register from the admin screen

- **GIVEN** a `CnAdminActionCard` with `appId: "pipelinq"` and `action: "provision"`
- **WHEN** the admin clicks its button
- **THEN** it SHALL `POST /apps/pipelinq/api/setup/action/provision`
- **AND** SHALL show a spinner until the request settles
- **AND** SHALL show the server's message

### Requirement: REQ-SETUP-CLOSE-001 A closed setup wizard is recorded on the server

When the manifest declares `setup.dismissAction`, `CnAppRoot` SHALL post
`/apps/{appId}/api/setup/action/{dismissAction}` with `{ finished }` once when the user
closes or finishes the setup wizard, and SHALL emit `setup-wizard-dismissed`. A failed
post SHALL NOT keep the wizard open. Without the key, nothing SHALL be posted and the
close SHALL be remembered in the browser as before.

#### Scenario: Closed in one browser, closed in another

- **GIVEN** an app with `setup.dismissAction: "dismiss-setup"` and an unanswered optional step
- **WHEN** the administrator closes the wizard, and the app's status then reports `dismissed: true`
- **THEN** the wizard SHALL NOT open by itself in another browser

#### Scenario: A version bump asks again

- **GIVEN** the status reports `dismissed: 1`
- **WHEN** the manifest's `setup.version` is 2
- **THEN** the wizard SHALL open by itself again

### Requirement: REQ-SETUP-CLOSE-002 A config-fields step draws its intro

A `config-fields` step with a `body` SHALL draw it as an info note above its fields, the
same way choice and run-action steps do.

#### Scenario: The organisation step

- **GIVEN** a config-fields step with the body "Your organisation details…"
- **WHEN** the wizard shows that step
- **THEN** the body SHALL be visible above the fields

### Requirement: The summary lists only filled fields

The summary row of a `config-fields` step MUST list only the fields that hold a non-empty value, as `label: value`, and MUST read "Not set" when none do.

#### Scenario: Some fields filled

- GIVEN an organisation step with name filled and KvK and VAT empty
- WHEN the summary renders
- THEN its row reads only the name

#### Scenario: Nothing filled

- GIVEN an organisation step with every field empty or blank
- WHEN the summary renders
- THEN its row reads "Not set"
