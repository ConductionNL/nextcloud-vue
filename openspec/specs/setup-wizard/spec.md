# setup-wizard Specification

## Purpose

TBD - created by archiving change board-wizard-step. Update Purpose after archive.

## Requirements

### Requirement: The board wizard step reads as the board

In the board look a done step SHALL draw a white check on its green circle and its label in the main text; an upcoming step's number SHALL be 700; a setup step's parts SHALL be 16px apart with no note margin.

#### Scenario: Voorbeeldgegevens
- THEN the intro, the two choices and the note are 16px apart

### Requirement: The address can open the setup wizard at a step

When the address carries `?setup=<stepId>` and the app's setup has a step with that id, `CnAppRoot` SHALL open the
setup wizard at that step, also after the setup was finished or dismissed. `CnSetupWizard` SHALL open on its
`startStep` when a step has that id, over resuming, and SHALL ignore a `startStep` no step has. `?setup=open` SHALL
keep opening the wizard at its own start, and a step id the setup does not have SHALL open nothing.

#### Scenario: An admin is sent to the catalogue step

- **GIVEN** an app whose setup has the steps `welcome`, `demo-data` and `store`, all done
- **WHEN** the admin follows a link to `?setup=store`
- **THEN** the setup wizard opens at the step `store`

### Requirement: The address can open the setup wizard

CnAppRoot SHALL open the setup wizard when the current route's query has
`setup=open` and the manifest declares setup steps, also when the wizard was
finished or dismissed before. Without that query, or for an app without setup
steps, nothing SHALL change.

#### Scenario: A finished setup opens again from the address

- **GIVEN** an app whose setup steps are all done
- **WHEN** the route's query is `setup=open`
- **THEN** the cancellable setup wizard is open

#### Scenario: An app without setup steps ignores the query

- **GIVEN** an app whose manifest has no setup steps
- **WHEN** the route's query is `setup=open`
- **THEN** no setup wizard opens
