## ADDED Requirements

### Requirement: A header link address is filled from the record and hidden when a token is empty

A detail page header link (`href`) SHALL fill `@object.@self.<field>` tokens from the record, and `|origin` SHALL keep only the origin (`https://host:port`) of the value. A link with a token that fills to an empty string SHALL NOT be shown. A literal `href` SHALL behave as before.

#### Scenario: The address is filled from the record

- **GIVEN** a detail page with a header action `{ "type": "handler", "href": "@object.@self.uri|origin/index.php/apps/opencatalogi/publications/@object.id" }`
- **WHEN** the record loads
- **THEN** the action renders as a real `<a href>` with the tokens filled from the record

#### Scenario: A token that stays empty hides the link

- **GIVEN** the same action and a record without `@self.uri`
- **WHEN** the page renders
- **THEN** the link is not shown

#### Scenario: A static href is unchanged

- **GIVEN** an action with a literal `href`
- **WHEN** the page renders
- **THEN** it behaves as before
