## ADDED Requirements

### Requirement: A category only sourced cards name is a category of the page
A reports page MUST treat each category that a card read from `config.cardSource` names, and that `config.categories` does not declare, as a category of the page, labelled with its own key and ordered after the declared categories. The category filter MUST offer it and the board look MUST give it a section of its own. A category that only a declared card names MUST NOT become a category this way.

#### Scenario: a category only the objects name
<!-- @e2e exclude covered by tests/components/CnReportsPageSourceCategories.spec.js (jest) -->
- **GIVEN** a sourced dashboard in category `compliance` and no `categories` in the config
- **WHEN** the reports page loads
- **THEN** the category filter offers `compliance`

#### Scenario: the board look gives it a section
<!-- @e2e exclude covered by tests/components/CnReportsPageSourceCategories.spec.js (jest) -->
- **GIVEN** the board look and a sourced dashboard in the undeclared category `compliance`
- **WHEN** the reports page loads
- **THEN** the dashboard sits in a section headed `compliance`, not among the cards without a category
