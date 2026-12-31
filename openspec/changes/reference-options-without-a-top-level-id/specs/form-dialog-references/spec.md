## ADDED Requirements

### Requirement: A reference picker lists objects whose id is only in @self

A reference field SHALL list every referenced object that has an id, whether the id is the object's own `id` or the one in `@self`.

#### Scenario: A picker lists a GEMMA element

- **GIVEN** a reference field to the `element` schema whose rows carry their id only in `@self`
- **WHEN** the picker searches and the register answers with those rows
- **THEN** the picker offers each row under its `@self.id` with its name as the label
