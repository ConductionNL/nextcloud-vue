## ADDED Requirements

### Requirement: The visibility filter can go without a visible label

With `visibilityLabel: false` the manage timeline's visibility filter SHALL
draw no visible label and SHALL keep "Visibility" as its accessible name.
Without the key it SHALL show the "Visibility" label as before.

#### Scenario: No visible label, same accessible name

- **GIVEN** a manage timeline with `visibilityLabel: false`
- **THEN** the visibility filter draws no visible label
- **AND** its accessible name is "Visibility"

#### Scenario: Without the key the label shows

- **GIVEN** a manage timeline without `visibilityLabel`
- **THEN** the visibility filter shows the label "Visibility"
