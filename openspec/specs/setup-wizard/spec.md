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

### Requirement: A setup step can be skipped

A setup step with `skippable: true` SHALL offer "Skip this step" in the wizard footer, except on the last step. Skipping SHALL move to the next step without validating the step and without saving any of it.

#### Scenario: PqInstellen Organisatie

- **GIVEN** the organisation step with `skippable: true`
- **WHEN** the admin clicks "Deze stap overslaan"
- **THEN** the wizard shows step 5 and no organisation field was written

### Requirement: A setup step can mark its fields optional

A config-fields step with `optionalLabels: true` SHALL put "(optional)" after the label of every field its schema does not require, and SHALL show its `note` under the fields.

#### Scenario: PqInstellen Organisatie

- **THEN** "Naam organisatie (optioneel)" … "Website (optioneel)", and under them "Per veld opgeslagen als je verdergaat …"

### Requirement: The recap can say why and open a step again

The summary recap SHALL show a step's `summaryHint` under its row. A summary step with `summaryEditable: true` SHALL give
each recap row of a step a Change button that opens that step without validating the current one.

#### Scenario: changing the language from the recap
- **GIVEN** a summary step with `summaryEditable: true` after a `language` step
- **WHEN** the reader presses Change on the Language row
- **THEN** the wizard shows the Language step and emits `step-change` with its index

### Requirement: A config-fields step can hold a repeatable group

A `config-fields` property of type array of objects with `repeatable: true` SHALL be drawn as rows of the items'
sub-fields with add and remove buttons, and SHALL be saved as one list without the rows left empty. A step with
`action` SHALL post its values to `/api/setup/action/{action}`, and SHALL stay open with the answer's message when the
answer says `success: false`.

#### Scenario: two administrations
- **WHEN** the reader fills two rows and presses Next
- **THEN** the step posts `{ administrations: [row1, row2] }` to its action
