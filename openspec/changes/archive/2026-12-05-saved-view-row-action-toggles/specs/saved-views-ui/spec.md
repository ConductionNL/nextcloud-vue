## ADDED Requirements

### Requirement: A view can turn off the header filters and the built-in row actions
A view's `overrides` MUST pass `showEditAction`, `showCopyAction`, `showDeleteAction` and `headerFilters` through as the
CnIndexPage props of the same name while the view is active.

#### Scenario: A view without row actions or column filters
- GIVEN a default view with `overrides: { actions: [], showEditAction: false, showCopyAction: false, showDeleteAction: false, headerFilters: false }`
- WHEN the view is applied
- THEN the page config carries those values
- AND the list draws no row actions column and no filter button on its column heads

### Requirement: The column chooser leads the board header buttons
Under the board look `orderedHeaderButtons` MUST rank a `columns` button before Export; without the board look the
declared order MUST stay.

#### Scenario: Kolommen, Exporteren, Nieuwe zaak
- GIVEN header buttons export (tertiary), columns (tertiary) and add (primary) under the board look
- WHEN the header renders
- THEN the order MUST be columns, export, the buildiq square, add
