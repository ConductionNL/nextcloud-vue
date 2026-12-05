## ADDED Requirements

### Requirement: A link badge is a widget text per language

CnLinksWidget SHALL declare `sections[].links[].badge` translatable, and CnLinksWidgetForm SHALL edit and keep it.

#### Scenario: A badge stored per language

- **GIVEN** a link whose badge is `{ "nl": "nieuw", "en": "new" }`
- **WHEN** a Dutch reader opens the page
- **THEN** the pill reads "nieuw"

#### Scenario: Saving the form keeps the badge

- **GIVEN** a link with a badge
- **WHEN** the form is saved without touching it
- **THEN** the badge is unchanged
