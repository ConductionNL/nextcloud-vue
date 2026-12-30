# object-actions

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [object-actions](../../changes/archive/2026-12-05-object-actions/)

## Purpose

A page offers the actions OpenRegister lists for an object (OpenRegister `object-actions-declared-and-run`, D-5): the
detail page's Actions menu, an index page's selection strip and row menu, and the macros widget all read and run the
same list (`useObjectActions`).

## Requirements

### Requirement: A page offers the actions OpenRegister lists for an object

A detail page with `actionsFrom: "openregister"` SHALL offer in its Actions menu every action OpenRegister lists for
the record on the header surface, in `actionsInclude` order when given. An action with input fields SHALL open a
dialog over its input schema before it runs; an action listed as not available SHALL be disabled with the server's
reason; a run SHALL post the inputs to the action's route, say when it continues in the background, and refresh the
page. A manifest `object-action` SHALL run the named action on the page's object.

#### Scenario: publishing a decision
- **GIVEN** a decision whose schema declares `publish` with a required `from` date
- **WHEN** the reader chooses Publish in the Actions menu
- **THEN** a dialog asks for the date, and confirming posts `{ inputs: { from } }` to `.../actions/publish`

#### Scenario: an unavailable action says why in the menu
- **GIVEN** a record for which OpenRegister lists `assign-to-me` as not available, with the reason "Someone else already took this on."
- **WHEN** the reader opens the page's Actions menu
- **THEN** the Assign to me item is disabled and shows the reason as visible text under its name, not only as a tooltip (a disabled item gets no hover)

#### Scenario: a declared object-action and the listing name the same key
- **GIVEN** a page that declares a header action `{ type: "object-action", action: "assign-to-me", group: "Status" }` and has `actionsFrom: "openregister"`, and OpenRegister lists `assign-to-me`
- **WHEN** the reader opens the Actions menu
- **THEN** it holds one Assign to me item, the declared one, with the listing's availability, reason and inputs

### Requirement: A selection can run an action OpenRegister offers in bulk

An index page with `actionsFrom: "openregister"` SHALL add to its selection strip every action OpenRegister lists for
the schema whose `surfaces` include `bulk`, in `actionsInclude` order when given. Choosing one SHALL post the selected
ids and the inputs to the schema's action route in one request, say when it continues in the background, report a
refusal with the server's message, and read the list again.

#### Scenario: closing a selection
- **GIVEN** a schema whose `close` action lists the bulk surface
- **WHEN** the reader selects two rows and chooses Close
- **THEN** `{ ids, inputs }` is posted to `/api/object-actions/{register}/{schema}/close` once and the list reloads

### Requirement: A row can run an action OpenRegister declares

An index page row action with `type: "object-action"` and `action: "<key>"` SHALL run that action on the row it was
picked on, against the page's register and schema, and read the list again when it succeeds.

#### Scenario: closing one case from the list
- **GIVEN** a case list with a row action `{ type: "object-action", action: "close" }`
- **WHEN** the reader picks Close in a row's menu
- **THEN** the inputs are posted to `/api/objects/{register}/{schema}/{id}/actions/close` and the list reloads

### Requirement: The macros widget reads the same list

CnMacrosWidget with `content.actionsFrom: "openregister"` SHALL show the record's `flow` actions from the same list
(`GET /api/objects/{register}/{schema}/{id}/actions`) instead of reading the schema's declarations, labelled in the
reader's language. An action listed as not available SHALL be shown disabled with the server's reason; a run SHALL go
through the same run route, and a refused run SHALL say so. `macrosFrom` SHALL still narrow and order the list.
Without `actionsFrom` the widget SHALL keep reading the schema.

#### Scenario: a case's macros from its action list
- **GIVEN** a case whose list holds a `flow` action `woo-finish` and an unavailable `flow` action `suspend` with a reason
- **WHEN** the macros widget with `actionsFrom: "openregister"` is drawn
- **THEN** both are listed, Execute on `suspend` is disabled with its reason, and the schema is not read
