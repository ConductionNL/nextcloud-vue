# form-dialog Specification

## Purpose

TBD - created by archiving change data-widget-options-from. Update Purpose after archive.

## Requirements

### Requirement: The data widget's inline picker reads an optionsFrom source

`CnObjectDataWidget` SHALL read a field's `optionsFrom` (the schema's
`x-options-from` or the widget's `overrides[key].optionsFrom`) once per field,
SHALL offer its options in the source's order in the inline select, and SHALL
display a stored value by the label the source gives it. When the source fails
or gives no options, the select SHALL offer the schema's `enum` and the value
SHALL display as before.

#### Scenario: The administrator's order is offered inline

- **GIVEN** a field `wooCategory` with enum `infocat001`, `infocat002`, `infocat003` and an override `optionsFrom` whose source answers `infocat003`, `infocat001`
- **WHEN** the data widget opens the field's inline picker
- **THEN** it offers `infocat003` before `infocat001`, by their source labels

#### Scenario: The stored code reads as its name

- **GIVEN** the object stores `infocat002` and the source labels it "Adviezen"
- **WHEN** the data widget renders the field
- **THEN** it shows "Adviezen", not `infocat002`

#### Scenario: A failing source keeps the enum

- **GIVEN** the source answers an error
- **WHEN** the data widget opens the field's inline picker
- **THEN** it offers the schema's enum values

### Requirement: A field offers only the values its controlling field allows

A form field whose property (or items) declares `x-openregister-dependent-values` SHALL offer only the values in the
row of the controlling field's current value, and all its values when the table has no row for that value. When the
controlling field changes, the form SHALL clear a held value that the new row does not allow.

#### Scenario: a closed-source module
- **GIVEN** `licence` with `controlledBy: licentietype` and `allowed: { "Closed source": [] }`
- **WHEN** the licence type is Closed source
- **THEN** the licence field offers no options and a licence picked before is cleared

### Requirement: A form can close on a note

CnFormDialog SHALL draw its `footnote` as a note under the last field, with an information icon, and SHALL draw none
when it is empty. CnDetailPage SHALL give its record edit form the `editFootnote`, through the host translate.

#### Scenario: Board PqTicketBewerken

- **GIVEN** the ticket page with `editFootnote` set
- **WHEN** the agent opens "Ticket bewerken"
- **THEN** the form ends on the note, under "Bericht aan de klant", across the form's width

### Requirement: A field override can ask for the full width and for textarea rows

In a two-column CnFormDialog a field whose override sets `width: 'full'` MUST span both columns, whatever its widget. A textarea field MUST be as many rows high as its `rows` (a positive whole number) and 4 rows without it. A single-column form MUST ignore `width`.

#### Scenario: The ticket edit dialog as the board draws it
- GIVEN a two-column edit form with overrides `title: { width: 'full' }` and `description: { widget: 'textarea', rows: 3 }`
- WHEN the dialog opens
- THEN Title spans both columns and Description is a three-row textarea across both columns
- AND a field without overrides keeps its half of the row

### Requirement: A select field can read its options from a source

A form field with `optionsFrom` (or a schema property with `x-options-from`) SHALL render as a select over the rows of that source, or a multiselect for an array field. The value of an option SHALL be read at `valueField` (default `id`, else the uuid) and its label at `labelField` (default `title`, else `name`). The form SHALL store the value and show a held value by its label.

#### Scenario: Picking a taakveld

- **GIVEN** a field with `optionsFrom: { register: 'dossiq', schema: 'taakveld', valueField: 'code', labelField: 'name' }`
- **WHEN** the form opens
- **THEN** the select offers each taakveld by its name, in the register's order
- **AND** choosing "Bestuur" stores `0.1`

#### Scenario: Editing a held value

- **GIVEN** an object whose taakveld is `2.1`
- **WHEN** the edit form opens
- **THEN** the select shows "Verkeer, wegen en water"

#### Scenario: Searching

- **WHEN** the reader types "brand"
- **THEN** only options whose label or value holds it remain, without another read of the source

### Requirement: A field names what a wrong value is

A field whose value does not match its `validation.pattern` SHALL show its `validation.patternMessage`, translated, and "Invalid format." when it has none.

#### Scenario: a wrong email address
- GIVEN an email field with `patternMessage` "Invalid email format"
- WHEN the agent types `jan@example`
- THEN the field reads "Invalid email format"

### Requirement: A form can ask for a field the schema hides elsewhere

A `fieldOverrides[key].hidden: false` SHALL put a `visible: false` property on the form; columns and other surfaces SHALL keep hiding it.

#### Scenario: a client's website on the create form
- GIVEN the client schema hides `website`
- WHEN the create form overrides `website` with `hidden: false`
- THEN the form asks for the website

### Requirement: A field can warn without blocking the save

A field with `warnWhen` SHALL show its text under the field while its condition holds, and SHALL NOT block the save. A field with `requiredWhen` SHALL be required while its condition holds.

#### Scenario: A scheme and choices both set

- **GIVEN** a property with a concept scheme and choices
- **WHEN** the form opens
- **THEN** a note under the choices says the scheme wins, and the form saves

### Requirement: A section can be folded

A section with `sectionCollapsed` on one of its fields SHALL fold and unfold from its heading, a button with `aria-expanded`, opening folded when the value is `true`.

#### Scenario: More options

- **GIVEN** `defaultValue` in the section "More options" with `sectionCollapsed: true`
- **WHEN** the form opens
- **THEN** the heading shows folded, and activating it shows the field

### Requirement: A list of strings is edited one per line

A field with `widget: 'lines'` SHALL edit a list of strings as text with one per line, trimming each line and dropping the empty ones.

#### Scenario: Choices

- **WHEN** the reader types " a ", "" and "b" on three lines
- **THEN** the field holds `['a', 'b']`

### Requirement: An option can show a colour or an icon

A select with `optionSwatches` or `optionIcons` SHALL draw the colour or icon of an option's value before its label, in the list and in the chosen value.

#### Scenario: Status colour

- **GIVEN** `optionSwatches: { grey: '#888' }`
- **THEN** the option grey shows a grey dot

### Requirement: A create form can start from a saved template

A create form with `templateSource` SHALL offer the record templates of that register and schema. Picking one SHALL fill
the form with the template's values that still fit a field of the form, SHALL name the values left out, and SHALL keep
what the person already changed. An edit form SHALL offer no templates.

#### Scenario: a property removed since the template was saved
- **GIVEN** a template with values for `title` and `room`, and a form that no longer has `room`
- **WHEN** the person picks the template
- **THEN** the title is filled and the form says `room` was not taken from the template

### Requirement: A board text area is as many lines as its rows

In the board look, a form text area whose field sets `rows` SHALL be that many lines tall on the normal leading, plus
its padding and border. A text area without its own `rows` SHALL stay three lines tall.

#### Scenario: Board PqTicketBewerken

- **GIVEN** the ticket edit form with "Bericht aan de klant" at `rows: 2` and "Omschrijving" at `rows: 3`
- **THEN** "Bericht aan de klant" is 58px tall and "Omschrijving" 76px

### Requirement: A field can edit one key inside an object property

A field override key or include entry that is a dotted path SHALL produce a field for the property it names inside an object property, with that property's widget. CnFormDialog and CnObjectDataWidget SHALL show the value from inside the object and save the object with the edited key and its other keys unchanged.

#### Scenario: Teams of a case type

- **GIVEN** a case type with `handling: { teams: ['woo'], deadline: 28 }` and a form with `fieldOverrides: { 'handling.teams': {} }`
- **WHEN** the reader adds the team `avg` and saves
- **THEN** the saved object has `handling: { teams: ['woo', 'avg'], deadline: 28 }`

#### Scenario: An object property with a widget from config

- **GIVEN** an object property without a schema widget
- **WHEN** a field override names `widget: 'json'` for it
- **THEN** the form shows it

### Requirement: A source from a missing app falls back to a text field

A form field whose `optionsFrom` names an app in `requiresApp` SHALL NOT read its source while that app is not
installed. The field SHALL be drawn as a text input that stores the typed value, with the block's `missingText` under
it when given.

#### Scenario: case type without Shillinq
- **GIVEN** a field `iv3TaskField` with `optionsFrom: { register: "shillinq", schema: "BbvTaakveld", valueField: "code", requiresApp: "shillinq", missingText: "Installeer Shillinq om uit de BBV-lijst te kiezen" }`
- **AND** Shillinq is not installed
- **THEN** the field is a text input with that sentence under it and no request is sent

### Requirement: A reference field can create through its own registry modal

A select-or-create reference field with `createModal` naming a `kind: 'modal'` registry entry SHALL mount that dialog's component on top of the form on Create (not in the app's single modal slot, so a form that is itself a registry modal stays open), with `initialData` holding the typed term in the label field and the field's `createModalProps`, each `@answer.<key>` replaced by that form value. The new object the dialog reports with `created` SHALL be selected in the field. A `close` without `created` SHALL leave the field as it was. A `createModal` that is not a registered modal SHALL be ignored.

#### Scenario: Creating a contact for the chosen client

- **GIVEN** a lead form whose client is `c-1` and whose contact field has `createModal: 'ContactCreateDialog'` and `createModalProps: { client: '@answer.client' }`
- **WHEN** the user types "Jan" in the contact picker and chooses Create
- **THEN** ContactCreateDialog opens with `client: 'c-1'` and `initialData: { name: 'Jan' }`
- **AND** the contact it creates is selected

### Requirement: A select-or-create picker can follow another answer

A select-or-create reference field with `pickerFilter` SHALL scope its options by those filters, each `@answer.<key>` replaced by that form value. An unanswered value SHALL scope to nothing.

#### Scenario: The contacts of the chosen client

- **GIVEN** a contact field with `pickerFilter: { client: '@answer.client' }`
- **WHEN** the user chooses client `c-1`
- **THEN** the contact picker is scoped to `{ client: 'c-1' }`

### Requirement: A field can show content under its control

A field with `hintWidget` naming a registered component SHALL show that component under its control, with the field, its value and every answer of the form as props. A host's `#field-{key}-hint` slot SHALL be shown instead when given. A name nothing answers to SHALL show nothing.

#### Scenario: A hint that follows the category

- **GIVEN** a category field with `hintWidget: 'CategoryRoutingHint'`
- **WHEN** the user enters "solar"
- **THEN** CategoryRoutingHint under the field receives `value: 'solar'`

### Requirement: A registered field control can follow and fill other answers

A field whose `widget` names a registered component SHALL mount that component with every answer of the form as `formData`, besides the field's own value, so its choices can follow another field. The component SHALL be able to write an answer that goes with its value by emitting `set-field` with `{ key, value }`; the form SHALL write that answer as if the user had given it.

#### Scenario: A stage list follows the chosen pipeline
- **GIVEN** a ticket form whose `stage` field names a registered stage picker and whose `pipeline` answer is a pipeline's id
- **WHEN** the form mounts the picker
- **THEN** the picker SHALL receive `formData` holding that `pipeline` answer

#### Scenario: Picking a stage writes its order too
- **GIVEN** the stage picker of the scenario above
- **WHEN** the user picks a stage and the picker emits `set-field` with `{ key: 'stageOrder', value: 2 }`
- **THEN** the form SHALL hold the picked stage under `stage` and `2` under `stageOrder`

### Requirement: A create form offers a draft served for a chosen value

CnFormDialog SHALL accept `draftFrom` with a field `key` and a `handler`. Whenever the `key` field of a create form holds
a new value, the dialog SHALL call the handler with that value and the form's data, and SHALL offer the answered
`values` in its draft note with Restore and Discard. The dialog SHALL NOT apply a served draft without Restore, and
Discard SHALL only withdraw the offer. A draft this browser kept SHALL be offered first. An empty value, a null answer,
an answer without values, an unknown handler or a failed call SHALL offer nothing, an answer for an earlier value SHALL
never replace the offer for a later one, and an edit form SHALL NOT ask. An `open-form` action's `draftFrom` SHALL reach
the dialog.

#### Scenario: The chosen case type has a draft
- **GIVEN** a create form with `draftFrom: { key: "caseType", handler: "servedDraft" }`
- **WHEN** a case type is picked for which the handler answers `{ values: { title: "Half-written" } }`
- **THEN** the form offers the draft, the title stays empty, and Restore fills it with "Half-written"

#### Scenario: Nothing answers
- **GIVEN** the same form while the handler answers null or fails
- **WHEN** a case type is picked
- **THEN** no draft is offered

### Requirement: A form takes a layout served for a chosen value

CnFormDialog SHALL accept `layoutFrom` with a field `key` and a `handler`. Whenever the form's `key` field holds a new
value, the dialog SHALL call the handler with that value and the form's data, and SHALL lay the answered per-field
overrides over `fieldOverrides`, key by key, so the answer's `order`, `section` and `label` decide where and under which
heading each field is drawn. An empty value, a null answer, an unknown handler or a failed call SHALL leave the form as
`fieldOverrides` built it, and an answer for an earlier value SHALL never replace the layout of a later one. An
`open-form` action's `layoutFrom` SHALL reach the dialog.

#### Scenario: The chosen case type brings its layout
- **GIVEN** a create form with `layoutFrom: { key: "caseType", handler: "servedLayout" }`
- **WHEN** the handler picks a case type whose layout puts `requester` first under "Applicant"
- **THEN** the form draws the heading "Applicant" with the requester field first

#### Scenario: Nothing answers
- **GIVEN** the same form while the layout handler answers null or fails
- **WHEN** a case type is picked
- **THEN** the fields keep the order and headings `fieldOverrides` gives them

### Requirement: Rows are tidied before they are saved

A sub-objects field with `pruneWhen` SHALL save its rows trimmed, without empty optional keys, and without the rows whose `blank` keys are empty (and, with `invalid: true`, without rows missing a required key). A row the save drops SHALL NOT block the save.

#### Scenario: A blank checklist item

- **GIVEN** a status with checklist rows " Call " and ""
- **WHEN** the form is saved with `pruneWhen: { blank: ['title'] }`
- **THEN** the checklist saved is `[{ title: 'Call' }]`

### Requirement: An optional object has a switch

A field with `widget: 'object-switch'` SHALL render a switch. Turning it on SHALL fill the object with `defaults` and its dotted fields with the matching values. Turning it off SHALL write `null`, and the save SHALL keep it `null` whatever its dotted fields hold.

#### Scenario: Only in some cases

- **GIVEN** a field rule without a condition
- **WHEN** the reader turns on "Only in some cases" and picks "Field equals" with value "yes"
- **THEN** the rule saves `condition: { kind: 'fieldEquals', value: 'yes' }`
- **AND** turning it off again saves `condition: null`

### Requirement: A record template can hold a date relative to today

A record template value MAY be a relative date token: `@today`, `@today±Nd` (N calendar days) or `@today±Nwd` (N working days, Monday to Friday). When the template is picked in a create form, the token SHALL become that date on a field with a `date` or `datetime` widget, counted from the moment of picking with the time of day kept, in the format the field stores. On any other field the token SHALL be left out and named like any value that does not fit.

#### Scenario: A callback template sets a deadline two working days ahead

- **GIVEN** a task template whose `deadline` (format `date-time`) is `@today+2wd`
- **WHEN** a handler picks it on Thursday 10 December 2026 at 10:30
- **THEN** the form's deadline reads Monday 14 December 2026, 10:30

#### Scenario: A token on a text field is left out

- **GIVEN** a template whose `title` is `@today+2wd`
- **WHEN** it is picked
- **THEN** the title stays empty and the line under the picker names Title

### Requirement: A record remembers the template it started from

A schema property with `x-openregister-record-template: true` SHALL receive the id of the record template picked in a create form, so the record is saved with it and an app can count a template's use. Clearing the picker SHALL set it back to `null`. The property is normally `visible: false`, so the form never asks for it; a template's own value for it is ignored like any value of a field the form does not have.

#### Scenario: A task started from a template keeps its id

- **GIVEN** the crmTask schema has `recordTemplate` with `x-openregister-record-template: true` and `visible: false`
- **WHEN** an agent picks the template `t1` on New task and saves
- **THEN** the task is stored with `recordTemplate: "t1"`

