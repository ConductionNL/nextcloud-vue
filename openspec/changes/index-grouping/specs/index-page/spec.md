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

### Requirement: An index page shows its cards under headings by a field

An index page in the card view whose configuration names `rowGroups` SHALL draw one grid of cards per value of `rowGroups.field`, each under a heading with the title of the group and its row count, and SHALL draw the rows without a value last under `rowGroups.ungroupedTitle` (default "No group"). A row SHALL appear once.

#### Scenario: Cards under one heading per value
- **GIVEN** an index page in the card view with `rowGroups: { field: "portfolio" }`
- **WHEN** it renders rows of two portfolios and a row without one
- **THEN** it SHALL draw one grid per portfolio, each under a heading with the portfolio and its count
- **AND** the row without a portfolio SHALL come last under the "No group" heading

#### Scenario: A group takes its title from a record
- **GIVEN** `rowGroups.groups` holds a record whose `id` equals a group's value
- **WHEN** the card view renders
- **THEN** the heading SHALL show the record's title

#### Scenario: No grouping, no change
- **GIVEN** an index page in the card view without `rowGroups`
- **WHEN** it renders
- **THEN** it SHALL draw one grid and no heading
