# link-cards-page Specification

## ADDED Requirements

### Requirement: A links page can group its cards in sections

`CnLinkCardsPage` SHALL take `sections`, each `{ id?, title, cards?, cardsFrom?, stats? }`, and SHALL draw each section
after the flat `cards` groups, with its title as heading and its cards below it. A section's cards SHALL be gated and
linked as any other card.

#### Scenario: Sections with titles and cards

- **GIVEN** a `type: "links"` page with `sections`, each a title and cards
- **WHEN** it renders
- **THEN** each section shows its title and its cards

### Requirement: A section can read its cards from a schema

A section with `cardsFrom` `{ register, schema, filter?, route, param?, idField?, labelField?, descriptionField?, icon? }`
SHALL list the records of that schema and draw one card per record, labelled from `labelField` (default `title`) and
linked to `route` with the record id as `param` (default `id`).

#### Scenario: Cards from a schema

- **GIVEN** a section with `cardsFrom` a schema
- **WHEN** it renders
- **THEN** one card per record links to the declared route

### Requirement: A section can carry a stats row

A section's `stats` `[{ label, value }]` SHALL be drawn as a row of label and value pairs above that section's cards.

#### Scenario: Stats above the cards

- **GIVEN** a section with `stats` widgets
- **WHEN** it renders
- **THEN** the stats sit above that section's cards
