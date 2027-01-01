## ADDED Requirements

### Requirement: A grouped-cards widget opens a detail panel per card, downloads what it shows and warns on a truncated answer

A grouped-cards widget SHALL open, for a card, a side panel with the fields its declared `detail` block
reads from that item's endpoint; SHALL download a CSV of the shown items, in the declared columns and with
the current filter applied, under the declared file name; and SHALL warn that not every item is shown when
the answer says it was truncated.

#### Scenario: A card opens its detail panel
- **GIVEN** a grouped-cards widget with a declared `detail` block (an endpoint per item, with the item's id in its path)
- **WHEN** the user opens a card
- **THEN** a side panel shows the fields the block declares from that endpoint's answer
- **AND** closing it returns focus to the card

#### Scenario: The shown items are downloaded as CSV
- **GIVEN** a grouped-cards widget with a declared `download` action
- **WHEN** the user chooses it
- **THEN** a CSV of the shown items (the declared columns, the current filter applied) is downloaded with the declared file name

#### Scenario: A truncated answer is flagged
- **GIVEN** an endpoint answer that says it was truncated
- **WHEN** the widget shows it
- **THEN** a warning says not every item is shown
