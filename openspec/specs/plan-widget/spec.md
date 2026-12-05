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
