## ADDED Requirements

### Requirement: A reports page reads its cards from objects
A reports page MUST draw one card per object read from `config.cardSource.url` (rows at `responsePath`, or the `results` of the answer), mapping the object's fields to the card as `config.cardSource.fields` says, and MUST open `config.cardSource.route` with the card's `params` when a card is opened. A failed read or an empty answer MUST leave the declared cards alone and show no error.

#### Scenario: One card per object
<!-- @e2e exclude covered by tests/components/CnReportsPageCardSource.spec.js (jest) -->
- **GIVEN** an endpoint that answers two dashboard objects
- **WHEN** the reports page loads
- **THEN** two cards show, each with its mapped title, description and meta, and each opens the route with its id
