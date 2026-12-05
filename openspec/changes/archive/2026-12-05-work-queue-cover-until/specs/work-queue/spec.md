# work-queue Specification (delta)

## ADDED Requirements

### Requirement: A covered item says for whom and until when

A queue item marked `covered` SHALL name the colleague it is covered for by `coveredForName`, else by `coveredFor`.
When the item carries `coveredUntil`, a date, the line SHALL read "For {person}, until {date}" with the date in the
board's short form; without a readable date it SHALL read "Covering for {person}". An item that is not covered SHALL
carry no such line.

#### Scenario: A covered case with its last day
- **GIVEN** a queue item `covered: true`, `coveredForName: "Esra Demir"`, `coveredUntil: "2026-11-02"`
- **WHEN** the queue is drawn for a Dutch reader in 2026
- **THEN** the item reads "Voor Esra Demir, tot 2 nov"

#### Scenario: A covered item without a last day
- **GIVEN** a queue item `covered: true`, `coveredFor: "jan"` and no `coveredUntil`
- **WHEN** the queue is drawn
- **THEN** the item reads "Covering for jan"
