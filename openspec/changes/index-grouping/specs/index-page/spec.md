## ADDED Requirements

### Requirement: An index page folds child rows under their parent

An index page whose configuration names `parentField` SHALL show each child row directly under its parent row, indented by its depth, and SHALL give a parent a toggle that folds and unfolds its children. A row SHALL appear once.

#### Scenario: Children sit under their parent
- **GIVEN** an index page with `parentField: "parent"` and rows where one row names another as its parent
- **WHEN** the table renders
- **THEN** the child row SHALL be shown directly under its parent, indented
- **AND** only a row that has children SHALL have a fold toggle

#### Scenario: A parent folds its children
- **GIVEN** the table with a parent that has children
- **WHEN** the user activates the parent's toggle
- **THEN** the children and their descendants SHALL be hidden and the toggle SHALL report `aria-expanded="false"`
- **AND** activating it again SHALL show them
- **AND** the click SHALL NOT select or open the parent row

#### Scenario: Filtering never hides a match
- **GIVEN** a quick filter or search that leaves a child row but not its parent
- **WHEN** the table renders
- **THEN** the child SHALL be shown as a top row

#### Scenario: Nesting inside sections
- **GIVEN** both `rowGroups` and `parentField`
- **WHEN** the table renders and a parent is folded
- **THEN** the nesting SHALL apply within each section
- **AND** each section's heading and count SHALL be unchanged

#### Scenario: The manifest accepts it
- **GIVEN** a manifest that sets `config.parentField` on an index page
- **WHEN** it is validated
- **THEN** it SHALL be valid, and the docs page SHALL list the option
