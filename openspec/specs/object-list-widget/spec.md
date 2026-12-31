# object-list-widget Specification

## Purpose

TBD - created by archiving change cell-toggle-request. Update Purpose after archive.

## Requirements

### Requirement: A column can toggle a value through an endpoint

A column with `toggle` SHALL draw a switch cell that sends `{ [bodyKey]: on }` to the toggle's url, the row's `{field}`
and the page's `@objectId` filled in. With `updatesRecord` the answer SHALL become the page's record, and the cell SHALL
be read only while the record cannot be edited. A refused write SHALL put the cell back.

#### Scenario: Ticking a field into the case list

- **GIVEN** the fields table of case type ct-1 with a toggle on "In the list"
- **WHEN** the reader ticks Welstandsgebied
- **THEN** the list sends `{ "shown": true }` to `/apps/dossiq/api/case-types/ct-1/list-columns/welstandsgebied` and the page takes over the case type it answers

#### Scenario: A reader who cannot edit the case type

- **GIVEN** the page record cannot be edited
- **WHEN** the fields table draws "In the list"
- **THEN** each checkbox shows its state and cannot be changed

### Requirement: A list can be reordered by its order field

An object list with `reorder: { field }` SHALL show its rows in that field's order, let the reader move a row by dragging it or with Move up and Move down, renumber the rows, and write only that field, as a PATCH, on the rows whose number changed. It SHALL read out the row's new place, or the server's refusal, and SHALL start a new row last.

#### Scenario: Moving a status

- **GIVEN** statuses Intake (1, capacity 5), In behandeling (2), Afgerond (3)
- **WHEN** the reader moves In behandeling down
- **THEN** Afgerond gets order 2 and In behandeling order 3 by PATCHes of `order` alone, and Intake is not written and keeps capacity 5

### Requirement: An order is unique among its siblings

A form field with `unique` SHALL refuse, when the reader saves, a value another stored object already has among the objects its filter matches, showing the clash on the field.

#### Scenario: Two statuses with order 2

- **GIVEN** a status with order 2 in the same case type
- **WHEN** the reader saves another status with order 2
- **THEN** the form shows "Order is already used; choose another value." and does not save

### Requirement: A row can open the page its field names, and a list can create through an app endpoint

With `rowRouteField` and `rowRouteMap`, a row SHALL open the route the map gives for the row's value of that field, for the id at `rowRouteIdField` (else the row's id), falling back to `rowRoute`. With `createEndpoint`, a new row SHALL be posted to that endpoint, under `bodyKey` when given, beside `extra`. An `fkResolve` cell with `schemaFrom` SHALL resolve the reference in the schema the map gives for the row's field.

#### Scenario: A relationship to an organisation
- **GIVEN** a relationship row with `toType: client` and `toContact: k-9`
- **WHEN** the user opens the row
- **THEN** the client page of k-9 opens

### Requirement: A date cell can say its state, and groups keep a set order

A `date` cell SHALL show `pastText` beside a past date and `otherText` beside a later or empty one. An object list SHALL list the groups `groupOrder` names first, in that order.

#### Scenario: an ended relationship
- GIVEN a relationship whose end date has passed
- THEN its row reads the date in red and "Ended"; one without an end date reads "Active"

#### Scenario: an organisation's relationships
- GIVEN `groupOrder` Organisatie, Professioneel, Familie
- THEN the Organisatie group comes first whatever order the rows came in

### Requirement: A list can show each row's child records under it

An object list with `children: { schema, filter, … }`, whose `filter` names the link to the row with an `@row.<field>` token, SHALL read the children of every loaded row in one query on the list of row values, and SHALL show each row's children in a full-width row under it as a nested list that reorders within its row, runs its own row actions, and adds, edits and deletes. A child added there SHALL carry its row's value in the link field and go last. After a write in a nested list, the parent SHALL read the children again.

#### Scenario: The lessons of each module of a course

- **GIVEN** a course with modules Plants and Cells, and lessons Leaves and Roots in Plants and Nucleus in Cells
- **WHEN** the course's module list with `children: { schema: "lesson", filter: { courseId: "@row.id" }, reorder: { field: "order" } }` loads
- **THEN** one request reads the lessons with `courseId[]` set to both module ids
- **AND** Leaves and Roots show under Plants, and Nucleus under Cells

#### Scenario: Moving a lesson within its module

- **GIVEN** Leaves (1) and Roots (2) under Plants
- **WHEN** the reader moves Leaves down
- **THEN** Roots gets order 1 and Leaves order 2, by PATCHes of `order` alone, and no other module's lessons are written

### Requirement: A list value in a filter matches any of its values

A filter value that is a list SHALL be sent as `field[]=` for each value, so that any of them matches; an empty list SHALL be left out.

#### Scenario: Learning plans of two learners

- **GIVEN** a filter `{ learnerId: ["a", "b"], lifecycle: "active" }`
- **WHEN** the list loads
- **THEN** the request carries `learnerId[]=a&learnerId[]=b` and `lifecycle=active`

### Requirement: A row action can address its row

A row action's `target` SHALL resolve `@row.<field>` tokens against the row it is on, URI-encoded, before it is dispatched, and such an action SHALL NOT render as a static link.

#### Scenario: Opening the composer for a lesson

- **GIVEN** a row action `{ type: "navigate", target: "/courses/m1/lessons/@row.id/compose" }`
- **WHEN** the reader runs it on lesson l2
- **THEN** the router goes to `/courses/m1/lessons/l2/compose`

### Requirement: A list can edit a row in its own form

An object list with `editable: true` SHALL offer an Edit row action that opens its form filled with the row, and SHALL save it as a PATCH of the keys the form changed, writing nothing when nothing changed.

#### Scenario: Renaming a status keeps its capacity

- **GIVEN** a status with capacity 5, in a list whose form does not show capacity
- **WHEN** the reader renames it and saves
- **THEN** the request is a PATCH with the new name only, and the status keeps capacity 5

### Requirement: A select can follow another field

A select whose `optionsFrom` names `@answer.<key>` SHALL be read with that field's value and read again when it changes, SHALL keep only the rows `where` matches, read its options from `itemsPath`, and with `hideWhenEmpty` be left out while there are none.

#### Scenario: Formats of a property type

- **GIVEN** the format select reads the vocabulary's formats of `@answer.propertyType`
- **WHEN** the reader picks the type `string`, then `integer`
- **THEN** it offers email and uri, then is left out

### Requirement: An object list can turn its pager off
CnObjectListWidget MUST render neither the pager nor the "+N more" line when `content.pager` is `false`.

#### Scenario: a short list with more rows than its limit
- GIVEN an object list with `content.limit` 4, `content.pager` false and 5 matching objects
- WHEN it renders
- THEN it shows 4 rows, no pager and no "+1 more" line

### Requirement: A list can add read-only rows from an endpoint

An object list with `content.readOnlyRows` SHALL show, after its own rows, the rows the named endpoint answers that
match `where`, each marked read only: without row actions and opening nothing when clicked. The list's own rows SHALL
keep their actions and editing.

#### Scenario: A case type's inherited fields

- **GIVEN** the Velden list with `readOnlyRows` on the blueprint's propertyDefinitions where origin is inherited
- **THEN** the type's own fields are listed with their actions, followed by the inherited fields without any

### Requirement: A list can offer its rows as an export

An `object-list` with `content.export` SHALL offer a header action that downloads the list, as filtered on the page,
through OpenRegister's export endpoint, in CSV unless `format` says `excel`. With `group`, the action SHALL be shown to
members of that group only. OpenRegister SHALL still decide which rows anyone may read.

#### Scenario: DqZaakAssistent

- **GIVEN** the activity list exports for the group `ai-oversight`
- **WHEN** a member of that group opens the tab
- **THEN** the card header offers "Downloaden", which downloads this case's rows
- **AND** a handler outside the group sees no such button

### Requirement: A list can read its rows from an app endpoint

A list without register and schema SHALL read its rows from `content.endpointSource`, its params resolved against the record, rows at `responsePath` (default `results`) and the count at `total`. An `export` with a `url` SHALL download that app endpoint, its params resolved the same way, shown only to the named group.

#### Scenario: the assistant's records on a case
- **GIVEN** a list with endpointSource hermiq's subject route and `subjectId: "@objectId"`
- **WHEN** it is shown on case-1
- **THEN** it SHALL request the route with subjectId case-1 and show the answer's results

#### Scenario: the download for the oversight role
- **GIVEN** the list's export names hermiq's subject export and group ai-oversight
- **WHEN** a member of ai-oversight opens case-1
- **THEN** the card's Download SHALL open the export URL with subjectId case-1
- **AND** a reader outside the group SHALL see no Download

### Requirement: A refused save names its field

When the server refuses a create or an edit made in the list's form and the refusal names a field (a hook's `errors.property`, `errors.fields`, or a validation list `errors: [{ property, message }]`), the form SHALL show the refusal's message under that field and keep the message as the form's note, with the typing intact. A refusal that names no field SHALL stay the form's own message, in the server's words.

#### Scenario: a status name the case type already has
- **GIVEN** a statuses list whose server refuses a save with `errors: { message: "This case type already has a status called Ontvangen", property: "name" }`
- **WHEN** the person saves the form
- **THEN** the message SHALL show under the Name field
- **AND** the form SHALL stay open with what was typed

#### Scenario: a refusal without a field
- **GIVEN** a refusal `{ message: "A case type keeps one final status" }`
- **WHEN** the person saves the form
- **THEN** the form SHALL show that message as its result

### Requirement: A list can be locked by the record it sits on

`content.editableWhen` is a condition on the page record in the `visibleWhen` grammar. While it does not hold, the list MUST offer no Add (nor its extra adds or `createAction`), no Edit or Delete row action and no reorder, and MUST show `content.lockedNote` (through the host translate) in the Add's place. While the page record is still loading, the list MUST stay locked without a note. A list without `editableWhen` is unchanged.

#### Scenario: The lines of a sent quote are read-only
- GIVEN a quote page whose lines list has `editableWhen` `{ "field": "status", "op": "eq", "value": "draft" }` and a `lockedNote`
- WHEN the quote's status is `sent`
- THEN the list MUST show no Add, Add own line, Edit, Delete or Move up/down
- AND the locked note MUST be shown

#### Scenario: A draft quote's lines stay editable
- GIVEN the same list
- WHEN the quote's status is `draft`
- THEN Add, the extra adds, Edit, Delete and reorder MUST be offered and no note shown

### Requirement: A list can offer filter chips with counts
An object list MAY declare `content.filterChips` (`{ label?, allLabel?, chips: [{ id, label, when }] }`). The list MUST then draw All followed by one chip per entry, each with the number of loaded rows its `when` condition (the `visibleWhen` shape, `all` and `any` included) holds for, and picking a chip MUST narrow the rendered rows to the rows it holds for, without a refetch. Labels go through the app's translate.

#### Scenario: A standard's modules split into verified and claimed
- GIVEN a list of four compliance claims declaring chips Verified and Claimed
- WHEN the list renders
- THEN it MUST show All 4, Verified with the verified count and Claimed with the claimed count
- AND picking Claimed MUST show only the claimed rows

#### Scenario: A chip that matches nothing offers to clear the filter
- GIVEN a picked chip that holds for none of the loaded rows
- WHEN the list renders
- THEN it MUST show the "No items match this filter" state with Clear filter, which returns to All
