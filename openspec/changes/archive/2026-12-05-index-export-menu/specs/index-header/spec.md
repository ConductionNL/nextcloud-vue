# index-export-menu Delta: index-header

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [index-export-menu](../../)

## ADDED Requirements

### Requirement: An Export header button can be a menu of formats

A `headerButtons` entry with `action: "export"` and `menu: [{ format: "csv" | "excel", label, description? }]` SHALL be drawn as a menu button with the Export label and icon: one entry per known format, its label bold and its description muted under it, each running the page's export in that format; the button's `note` SHALL close the menu as a muted line. Labels go through the host translate. Without `menu` the Export button SHALL stay as it was.

#### Scenario: Export opens a menu of formats

- **GIVEN** an export header button with `menu` for csv and excel and a `note`
- **WHEN** the person opens it
- **THEN** the menu lists CSV and Excel with their descriptions muted under the labels, and the note as a muted last line
- **AND** choosing Excel runs the page's export as Excel

#### Scenario: Without menu the button is unchanged

- **GIVEN** an export header button without `menu`
- **THEN** it draws and acts as before

### Requirement: Header buttons can differ per view

CnIndexPage SHALL take `headerButtonsByView` (`config.headerButtonsByView`), `{ table?, cards?, list?, board?, map? }`, each a list as `headerButtons`. While the open view has an entry and no scope declares its own `headerButtons`, that list SHALL be drawn instead of `headerButtons`.

#### Scenario: The cards view has its own buttons

- **GIVEN** `headerButtonsByView.cards` set and no scope declaring `headerButtons`
- **WHEN** the cards view is open
- **THEN** the header draws the cards list instead of `headerButtons`

#### Scenario: A view without an entry keeps the page's buttons

- **GIVEN** `headerButtonsByView` without a `table` entry
- **WHEN** the table view is open
- **THEN** the header draws `headerButtons`
