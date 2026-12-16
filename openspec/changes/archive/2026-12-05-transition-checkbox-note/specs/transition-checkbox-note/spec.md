# transition-checkbox-note Delta: transition-checkbox-note

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [transition-checkbox-note](../../)

## ADDED Requirements

### Requirement: A switch input can carry a note

A `checkbox` input of CnTransitionInputFields SHALL draw its `input.note` under the switch in the muted style, as a text input does; without a note nothing SHALL be added.

#### Scenario: The note shows under the switch

- **GIVEN** a `checkbox` input with `input.note` set
- **THEN** the note is drawn under the switch in the muted style

#### Scenario: No note, nothing added

- **GIVEN** a `checkbox` input without `input.note`
- **THEN** nothing is drawn under the switch
