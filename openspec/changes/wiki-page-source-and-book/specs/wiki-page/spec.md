## ADDED Requirements

### Requirement: The wiki page reads its tree and article from a register
A `type: "wiki"` page with `register`, `schema` and `parentField` SHALL read its rows from OpenRegister when no `article` is passed.

#### Scenario: Mounting reads the tree and the open article
- **GIVEN** a wiki page with `register`, `schema` and a parent field
- **WHEN** it mounts
- **THEN** the tree and the open article are read from OpenRegister

### Requirement: Book mode shows a category as one document
A wiki page with `mode: "book"` SHALL show all articles of `category` in `orderField` order with a table of contents.

#### Scenario: A category renders as one book
- **GIVEN** a wiki page with `"mode": "book"` and a category
- **WHEN** it renders
- **THEN** all articles of that category show in order as one document with a table of contents

#### Scenario: Printing a book
- **GIVEN** book mode
- **WHEN** the user prints
- **THEN** the print view has no app chrome and one article per section
