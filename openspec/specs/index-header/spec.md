# index-header Specification

## Purpose

TBD - created by archiving change index-actions-menu-beside-tabs. Update Purpose after archive.

## Requirements

### Requirement: The header actions menu can stand beside the page tabs

An index page's header Actions menu (`headerButtons[]` with `action: "actions-menu"`) SHALL stand at the end of the page tabs' row when it declares `placement: "tabs"` and the page draws page tabs, and SHALL NOT also stand in the header. Without page tabs, or without that placement, it SHALL stay in the header. A menu with nothing to list SHALL NOT be drawn in either place.

#### Scenario: Acties beside the tabs

- **GIVEN** an index page with page tabs "Taken" and "Bestemmingen" and a header Actions menu with `placement: "tabs"` that lists Refresh
- **WHEN** the page renders
- **THEN** the Actions menu stands at the end of the tabs' row and not in the header, and choosing Refresh refreshes the list

#### Scenario: No tabs

- **GIVEN** the same header Actions menu on a page without page tabs
- **WHEN** the page renders
- **THEN** the menu stands in the header

### Requirement: The Actions menu exports the selection

The header Actions menu SHALL offer the built-in `export-selected` when its
`items` name it and the list's own export is allowed: `allowExport`, a schema
flagged exportable, and a register and schema slug to export from. Without
any of those it SHALL not be drawn, and SHALL not export when run. The entry SHALL be disabled, with a title saying why, until
one or more rows are selected. It SHALL read "Export selection as JSON"
through the library's translate. Choosing it SHALL download OpenRegister's JSON
export of the page's register and schema with the selected ids as `_ids`.

#### Scenario: Two selected case types as JSON
- **GIVEN** the case type list with `items: ["export-selected"]` and two rows selected
- **WHEN** the person chooses "Selectie exporteren als JSON"
- **THEN** the browser opens `/apps/openregister/api/objects/dossiq/caseType/export?format=json&_ids[]=<id 1>&_ids[]=<id 2>`

#### Scenario: Nothing selected
- **GIVEN** no row selected
- **WHEN** the menu is drawn
- **THEN** the entry SHALL be disabled

### Requirement: A header action can be offered to administrators only

A header action with `adminOnly: true` SHALL be left out of the header actions,
the Actions menu included, and a header button that runs it SHALL not be drawn,
unless Nextcloud reports the viewer as an administrator. Without `adminOnly` nothing SHALL change.

#### Scenario: A user who is not an administrator
- **GIVEN** a header action "Reload templates" with `adminOnly: true`
- **WHEN** a user who is not an administrator opens the list
- **THEN** the Actions menu SHALL not list it

### Requirement: An index page runs an api-call header action

An index page SHALL run a header action of type `api-call` itself, through the
shared actions dispatcher the detail and dashboard pages use: it SHALL call
the endpoint with the action's method and show the action's `successMessage`
or `errorMessage`, run through the app's translate. An action with `confirm:
true` SHALL run only after the person confirms. A call that went through SHALL
reload the list unless the action sets `refresh: false`; a failed call SHALL
not. Before, the page only emitted `header-action`, which no host handled, so
the click did nothing.

#### Scenario: Reload templates
- **GIVEN** the case type list's "Reload templates" (`api-call`, `confirm: true`)
- **WHEN** an administrator chooses it and confirms
- **THEN** the endpoint SHALL be called once, its message shown, and the list reloaded

### Requirement: The count line takes a singular and a plural form

`countSubtitle` SHALL accept `{ singular, plural }`, two i18n keys. The page SHALL pick the form by the collection's
total through the app's plural translation when CnAppRoot provides an app id, and SHALL take the singular for a total
of one otherwise. `{total}` SHALL be replaced by the total and, under the board look, `{shown}` by the rows on the
page. A string `countSubtitle` SHALL behave as before, and `countText` SHALL still win under the board look.

#### Scenario: One invoice

- **GIVEN** `countSubtitle` is `{ "singular": "{total} invoice", "plural": "{total} invoices" }` and the app's Dutch catalogue holds both forms
- **WHEN** a Dutch reader opens a list of one invoice
- **THEN** the line reads "1 factuur"

#### Scenario: Twelve invoices

- **GIVEN** the same page
- **WHEN** the list holds twelve invoices
- **THEN** the line reads "12 facturen"

### Requirement: An index header action can open the create form

A `headerActions` entry of `type: "open-form"` or `type: "open-modal"` without a `handler` SHALL run through the
library's action buttons when it is clicked from a header button, the header Actions menu or the actions bar: an
`open-form` entry opens the schema-driven create form for its `register` and `schema`, an `open-modal` entry opens its
registered modal. After the form saves, the list SHALL reload. The page SHALL still emit `header-action`. Entries with a
`handler` and entries of any other type SHALL behave as before.

#### Scenario: A header button opens the create form

- **GIVEN** `headerActions` holds `{ "id": "new-invoice", "label": "New invoice", "type": "open-form", "register": "shillinq", "schema": "invoice" }` and `headerButtons` holds `{ "action": "new-invoice", "variant": "primary", "label": "New invoice" }`
- **WHEN** the person clicks "New invoice"
- **THEN** the create form for the invoice schema opens over the list
- **AND** after it saves, the list reloads

#### Scenario: An entry with a handler keeps its handler

- **GIVEN** an `open-form` entry that also names a `handler`
- **WHEN** it is clicked
- **THEN** the handler runs and no form opens

### Requirement: A header button can be a text button
`headerButtons[].variant` SHALL accept `tertiary` besides `primary` and `secondary`. Any other value
SHALL resolve to `secondary`, the default.

#### Scenario: tertiary is kept
- GIVEN headerButtons `[{ action: "export", variant: "tertiary" }]`
- WHEN the page resolves its header buttons
- THEN the Export button has variant `tertiary`

#### Scenario: an unknown variant stays secondary
- GIVEN headerButtons `[{ action: "export", variant: "ghost" }]`
- THEN the Export button has variant `secondary`

### Requirement: A header button can open the column chooser
`headerButtons[].action: "columns"` SHALL draw a labelled menu beside the title with one checkbox per
governed column; toggling one SHALL change the visible columns as the table-head column menu does. Its
label SHALL default to "Columns" and its icon to `ViewColumnOutline`. The button SHALL NOT be drawn when
the page has no governed columns.

#### Scenario: default label and icon
- GIVEN headerButtons `[{ action: "columns" }]` on a page with columns
- THEN a button labelled "Columns" with the ViewColumnOutline icon is drawn

#### Scenario: no columns, no button
- GIVEN headerButtons `[{ action: "columns" }]` on a page without columns
- THEN no columns button is drawn

### Requirement: The header Actions menu lists what its items name

A `headerButtons` entry with `action: "actions-menu"` and `items` SHALL draw one menu beside the header buttons whose
entries are the named ones, in order: `header-actions`, a header action id, `import`, `export`, `refresh`,
`copy-selected`, `delete-selected` or `documentation`. `documentation` SHALL be a link to the page's documentation URL
that opens in a new tab, and SHALL be left out when the page has none. The selection entries SHALL be disabled while
no row is selected. Without `items` the menu SHALL list the header actions only.

#### Scenario: The board's Acties menu

- **GIVEN** `items` is `["goto", "import", "copy-selected", "delete-selected", "refresh", "documentation"]` and the page has a documentation URL
- **WHEN** the person opens the Acties menu
- **THEN** it lists those six entries in that order, and Documentation is a link in a new tab

#### Scenario: No items

- **WHEN** the button declares no `items`
- **THEN** the menu lists the page's header actions, and is not drawn when there are none

### Requirement: A header action can be a link

A header action with `type: "navigate"` and a `target` URL SHALL be drawn as a link to that URL.

#### Scenario: A manual link

- **GIVEN** a header action `{ id: "manual", label: "Handleiding", type: "navigate", target: "https://docs.example/handleiding" }`
- **WHEN** the menu renders
- **THEN** "Handleiding" is an anchor to that URL

### Requirement: The header Actions menu can draw group headings and separators

An `items` entry `{ "heading": "<i18n key>" }` SHALL draw a group heading (translated through the host translate) and
the entry `"separator"` SHALL draw a rule, each at its place in `items`. A heading or rule SHALL be drawn only when an
entry follows it before the next rule or the end, a rule SHALL never open the menu, and two rules in a row SHALL be one.
A menu whose items leave only marks SHALL not be drawn. Plain string items SHALL render as before.

#### Scenario: The board's groups

- **GIVEN** `items` is `[{ "heading": "Ga naar" }, "calendar", "agenda", "separator", "import", "separator", { "heading": "Selectie" }, "copy-selected", "delete-selected", "separator", "refresh", "documentation"]`
- **WHEN** the person opens the Acties menu
- **THEN** it draws the heading "Ga naar" over the two links, a rule, Import, a rule, the heading "Selectie" over the two selection entries, a rule, Refresh and Documentation

#### Scenario: An empty group

- **GIVEN** a group whose entries are all left out (no documentation URL, an unknown id)
- **WHEN** the menu is drawn
- **THEN** that group's heading and rule are not drawn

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
