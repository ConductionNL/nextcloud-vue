# Delta: detail-page

## ADDED Requirements

### Requirement: The record's primary stays in the header beside a next-step card

While a "what now" card shows, the primary act a record names through `primaryActionFrom` SHALL be
drawn as a primary button at the end of the header row, and the card SHALL keep the stage's own
primary action. Without a card the record's act SHALL stay the page's primary button. The act SHALL
be drawn once.

#### Scenario: A complaint in a stage with a card

- **GIVEN** a case whose case type names Record finding as its primary act, in a stage whose card names Next step
- **WHEN** a handler opens the case
- **THEN** the header row SHALL end with Record finding as a primary button
- **AND** the card SHALL show Next step
- **AND** Record finding SHALL NOT be a quick action or an entry of the Actions menu

#### Scenario: No card

- **GIVEN** the same case in a stage without a card
- **WHEN** a handler opens the case
- **THEN** Record finding SHALL be the page's primary button, as before

#### Scenario: Hidden by its own condition

- **GIVEN** the record's primary act is hidden by its own `visibleWhen`
- **WHEN** the card shows
- **THEN** the header SHALL draw no record primary and the card SHALL show the stage's action
