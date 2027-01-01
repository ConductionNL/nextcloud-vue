## ADDED Requirements

### Requirement: An index page can let the reader pick its register and schema

A manifest `type: "index"` page with `config.sourcePicker: true` SHALL show a register picker and a schema picker above its list, the schema picker narrowed to the picked register, and SHALL list the objects of the picked register and schema.

#### Scenario: Nothing is listed until both are picked
- **GIVEN** an index page with `config.sourcePicker: true` and no register or schema in the address
- **WHEN** it loads
- **THEN** it shows the register and schema pickers and a hint, and no list

#### Scenario: The pick is listed and titled
- **GIVEN** a picked register and schema
- **WHEN** the list loads
- **THEN** it reads the objects of that register and schema and the page title reads `<register> / <schema>`

#### Scenario: The pick survives a reload
- **GIVEN** a picked register and schema
- **WHEN** the reader reloads the page or opens a shared link
- **THEN** the address carries `?register=<slug>&schema=<slug>` and the same list opens

#### Scenario: Other index pages are unchanged
- **GIVEN** an index page without `config.sourcePicker`
- **WHEN** it loads
- **THEN** it mounts the index page type as before
