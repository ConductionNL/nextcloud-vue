# plan-widget Specification

## Purpose

TBD - created by archiving change board-plan-rows. Update Purpose after archive.

## Requirements

### Requirement: A plan reads as the board's ruled rows

A plan row SHALL show its item's description under the name when it has one. In the board look the rows SHALL be ruled, the name 15px/500, and the state a 13px/600 pill toned by state.

#### Scenario: the case plan
- **THEN** "Mijlpaal: verzoek compleet" reads at weight 500 over "bereikt op 4 okt", with a green "Bereikt" pill

### Requirement: A plan card can carry a note beside its title

The plan widget SHALL report `content.headerNote` (a string, translated through the app's translate) as the card
header's note when it is set, and report no header otherwise.

#### Scenario: the case plan's note
- **GIVEN** a case plan card with `headerNote` "Milestones and parts of this case"
- **THEN** the Zaakplan card's title row ends with "Mijlpalen en onderdelen van deze zaak"
- **AND** no line is drawn under the title

### Requirement: A record shows its planned steps

The `plan` detail widget SHALL read the record's plan from OpenRegister's case layer and SHALL draw its items as a tree of stages and items, each level in position order, with each item's state. It SHALL offer Start on an enabled discretionary item and Complete or Stop where the item's type and state allow, and SHALL send each move to OpenRegister, then read the plan again and refresh the page. A refused move SHALL be shown in OpenRegister's words. A 404 SHALL show `emptyText`; any other failure SHALL show an error with a retry.

#### Scenario: Completing a task

- **GIVEN** a case whose plan has the active task "Ask advice" under the stage Intake
- **WHEN** the handler presses Complete on it
- **THEN** the widget posts the transition to OpenRegister and shows the plan it reads back

#### Scenario: OpenRegister is down

- **GIVEN** the plan read fails with a 500
- **THEN** the widget shows an error with a retry, not an empty plan
