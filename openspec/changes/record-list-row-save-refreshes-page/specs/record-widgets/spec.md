## ADDED Requirements

### Requirement: A row save on rows from the page record refreshes the page

When a record list takes its rows from the page's record (`objectRows`), a successful row save (an endpoint row action, or an `open-form` row action's form) MUST announce `cn:page:refresh`, so the page reads its record again and the rows show the saved values. A list with its own endpoint source, or its own register and schema, MUST reload its own rows instead and MUST NOT announce a page refresh. A failed save MUST NOT announce a page refresh.

#### Scenario: A row form save on rows from the page record

- **GIVEN** a record list on a detail page whose rows come from the page's record
- **WHEN** an `open-form` row action saves its form, or an endpoint row action succeeds
- **THEN** the list announces `cn:page:refresh`, and the page reads its record again

#### Scenario: A row save on a list with its own source

- **GIVEN** a record list with its own endpoint source, or its own register and schema
- **WHEN** a row action saves
- **THEN** the list reloads its own rows and announces no page refresh
