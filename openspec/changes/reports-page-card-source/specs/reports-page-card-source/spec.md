## ADDED Requirements

### Requirement: A reports page can read its cards from a list of objects

A reports page with `cardSource` SHALL read the objects its `url` answers (at `responsePath` when given) and SHALL show one
card per object that has an id and a title, with the object's description, category and, when `fields.count` is set, its
count, and SHALL open `route` with the object's id as the `param` parameter. A failed read SHALL leave only the declared
cards.

#### Scenario: the report dashboards of a register as cards
- **GIVEN** a `cardSource` reading the dashboard objects of the `reports` register, with `fields.count` set to `widgets`
- **WHEN** the reports page loads
- **THEN** each dashboard shows as a card with its title, description, category and widget count, and opens the detail route with its id

#### Scenario: a category only the objects name
- **GIVEN** a sourced dashboard in category `compliance` and no `categories` in the config
- **WHEN** the reports page loads
- **THEN** the category filter offers `compliance`

#### Scenario: the read fails
- **GIVEN** declared `cards` and a `cardSource` whose url fails
- **WHEN** the reports page loads
- **THEN** only the declared cards show
