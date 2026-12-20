## ADDED Requirements

### Requirement: Reference cells that miss the cache in the same tick share one read per schema

`fkResolve` cells SHALL collect the ids they do not hold in the object store during one tick and read them per store and object type: with ONE `_ids` list read when two or more distinct ids are wanted, and with the store's own `fetchObject` when one id is wanted. Every cell SHALL show the same label it would show after a read of its own. An id the shared read does not return SHALL be read on its own, so a cell never shows less than it does today.

#### Scenario: A column of different references
- **GIVEN** a table of 20 rows whose `course` column (`widget: 'fkResolve'`) points at 20 different courses, none cached
- **WHEN** the table renders
- **THEN** one request reads the 20 courses with `_ids`, and every cell shows its course's label

#### Scenario: One reference
- **GIVEN** a table whose `fkResolve` column points at one course in every row, not cached
- **WHEN** the table renders
- **THEN** the course is read once with `fetchObject`, as before

#### Scenario: The shared read leaves an id out
- **GIVEN** a shared read for ids `a` and `b` that returns only `a`
- **WHEN** it settles
- **THEN** `b` is read with its own `fetchObject`, and its cell shows that label or the raw id

#### Scenario: The shared read fails
- **GIVEN** a shared read for ids `a` and `b`
- **WHEN** it fails
- **THEN** both are read with their own `fetchObject`, and no cell throws or blanks
