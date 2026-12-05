---
status: reviewed
---

# Action dialog Specification

**Archived changes**: [action-dialog-acts-and-sources](../../changes/archive/2026-12-05-action-dialog-acts-and-sources/), [action-dialog-fields-after-note](../../changes/archive/2026-12-05-action-dialog-fields-after-note/), [action-dialog-fields-and-acts](../../changes/archive/2026-12-05-action-dialog-fields-and-acts/), [action-dialog-optional-fields](../../changes/archive/2026-12-05-action-dialog-optional-fields/), [action-dialog-secret-field](../../changes/archive/2026-12-05-action-dialog-secret-field/), [action-dialog-share-look-and-outcome](../../changes/archive/2026-12-05-action-dialog-share-look-and-outcome/), [action-dialog](../../changes/archive/2026-12-05-action-dialog/)

## Purpose

An action dialog shows what the action will do before the user confirms it.

---

## Requirements

### Requirement: The action dialog's summary and facts read as the board

The action dialog SHALL draw the record's icon on a tinted tile, its facts as label over value without cell padding, and a note with the icon its config names.

#### Scenario: archiving a case
- **GIVEN** the archive dialog with `note.icon` LockOutline
- **WHEN** it opens on a case
- **THEN** the case's folder icon SHALL stand on a 36px tile
- **AND** the retention facts SHALL have their labels flush over their values
- **AND** the note SHALL show a lock

### Requirement: Each act posts to its own endpoint

With `confirm.requestsBy: { field, cases }` the dialog SHALL send the request that the chosen value of `field` names in
`cases`, with that request's `url` and `method`, and SHALL fall back to `confirm.request` when the value names none. The
confirm button SHALL read the chosen request's `label` when it has one. A body value that is exactly one `{fields.<name>}`
token SHALL send that field's value with its type kept. With `fieldsInBody: false` the dialog SHALL send the body alone.

#### Scenario: Board DqZaakSamenwerken "Overdragen"

- **GIVEN** a cards field `mode` with the cases `share` (POST to the shares url) and `handover` (PUT to the transfers url,
  `fieldsInBody: false`, body `{ targetOrganization: "{fields.organisation}" }`)
- **WHEN** the user chooses `handover`, picks an organisation and confirms
- **THEN** the dialog puts `{ targetOrganization: <the organisation's id> }` to the transfers url and posts nothing

### Requirement: A field shows only when another value says so

A field or the note with `visibleWhen` SHALL show only while its rule holds for another field's value (`field`) or a value
of the record (`path`): `equals`, `in`, `includes` or `filled`. A hidden field SHALL NOT be required and SHALL NOT be sent,
and a field whose rule reads a hidden field SHALL be hidden too. `note.textsBy: { field, cases }` SHALL give the note's text
per chosen value.

#### Scenario: Permission only for a share

- **GIVEN** a `permission` select with `visibleWhen: { field: "mode", equals: "share" }`
- **WHEN** the user chooses `handover`
- **THEN** the permission select is gone and the request carries no `permission`

### Requirement: A field reads its options from an endpoint

A select or checks field with `optionsSource` SHALL read its options from that endpoint source on open, keep the entries
whose fields equal `match`, take each value at `optionValue` and each label from the first `optionLabel` template that
fills. With `search: true` it SHALL read again with the typed term under `searchParam` once typing rests. A failed read
SHALL show `errorText`, or "The options could not be read.", and SHALL NOT pass for an empty list.

#### Scenario: Every partner organisation

- **GIVEN** an `optionsSource` answering three organisations, two of type `partner`, with `match: { type: "partner" }` and
  `optionLabel: ["{name} ({domain})", "{name}"]`
- **THEN** the select offers the two partners, one labelled with its domain and one without

#### Scenario: Grounds that cannot be read

- **GIVEN** an `optionsSource` whose read fails and `errorText` "The grounds could not be read."
- **THEN** that sentence shows under the field

### Requirement: Ticked can mean left out

A checks field with `sendUnticked: true` SHALL send the items left unticked rather than the ticked ones, and any field with
`sendAs` SHALL be sent under that key instead of its `field`.

#### Scenario: Fields a partner does not see

- **GIVEN** a checks field `shared` with `default: "all"`, `sendUnticked: true` and `sendAs: "fieldExclusions"`
- **WHEN** the user unticks "Status" and confirms
- **THEN** the request carries `fieldExclusions: ["status"]` and no `shared`

### Requirement: A checks field can tick in columns that exclude each other

A checks field with `columns: [{ field, label }]` SHALL draw a checkbox per column on every item, start with nothing ticked
and send each column as its own list under its `field`. With `exclusive: true` an item ticked in two columns SHALL show
`exclusiveText`, or "An item cannot be ticked in more than one column.", and SHALL keep the confirm off. `hideWhenEmpty`
SHALL hide a checks field without items. `requireOneOf` SHALL keep the confirm off until one of the named sent values
holds something. `source` SHALL read the record from an endpoint source.

#### Scenario: Board DqZaakDialogen "In tweeën splitsen"

- **GIVEN** a policy at `source` allowing only parties, and a party field with the columns "Moves" and "On both"
- **THEN** the documents section is hidden and the confirm is off
- **WHEN** the user ticks a party in both columns
- **THEN** the refusal line shows and the confirm stays off
- **WHEN** the user unticks "Moves" and confirms
- **THEN** the request carries `parties: []` and `partiesOnBoth: [<the party>]`

### Requirement: The action dialog can draw its fields after the note

With `fieldsAfterNote: true` the action dialog SHALL render its fields after the reason and the note, in document
order. Without the key it SHALL render the fields, then the reason, then the note.

#### Scenario: DqArchiveren

- **GIVEN** the archive dialog config sets `fieldsAfterNote: true` and has a checkbox field
- **WHEN** the dialog opens
- **THEN** the reason, the "Read only afterwards" note and then the checkbox follow the checklist

### Requirement: An action dialog asks for fields and reads a permission from a list

CnActionDialog SHALL render each entry of `fields` as a text, date, datetime or select input. A field is required unless `required: false`, and the dialog SHALL NOT confirm while a required field is empty. It SHALL send each field under its name beside the reason. Choosing a select option SHALL set the fields in its `fills` that are still empty. With `permission.listPath`, `allowedPath` and `reasonPath` SHALL read the entry of that list whose fields equal `permission.match`. `eyebrow` SHALL be filled from the record once it is read.

#### Scenario: Planning an item

- **GIVEN** the dialog with a template select, a title and a time
- **WHEN** the reader picks "Call someone back" and a time and confirms
- **THEN** the title is filled from the template and the dialog posts the template, the title and the time

#### Scenario: Archiving is not allowed

- **GIVEN** an acts endpoint answering `{ acts: [{ act: "archive", allowed: false, reason: "Only an archivist may archive." }] }`
- **THEN** the dialog shows that reason and does not confirm

### Requirement: An optional field says so beside its label

A CnActionDialog select or text field with `required: false` SHALL draw its label above the control followed by
"(optional)" in grey, the label's `for` naming the control. A select SHALL show its `placeholder`, filled from the
record. A required field SHALL keep its control's own label.

#### Scenario: DqUwWachtrij

- **GIVEN** the "Plan an item" dialog with an optional Template select
- **THEN** it reads "Sjabloon (niet verplicht)" over "Kies een sjabloon (optioneel)"

### Requirement: A field can start from the record and a secret is write-only

A field with `valuePath` SHALL start with that value of the record. A field of type `secret` SHALL be a password input with `autocomplete="new-password"` that never shows a stored value. While `storedPath` reads true on the record it SHALL say "Stored. Type a new value to replace it." and SHALL NOT be required, and the dialog SHALL send it only when something was typed.

#### Scenario: Renaming a cashier who has a PIN

- **GIVEN** the record `{ name: 'Anna', hasPin: true }` and the fields name (`valuePath: 'name'`) and pin (`secret`, `storedPath: 'hasPin'`)
- **WHEN** the user changes the name to "Anna B" and confirms
- **THEN** the dialog sends `{ name: 'Anna B' }` and no pin

#### Scenario: A new cashier

- **GIVEN** the record `{ name: 'Bram', hasPin: false }`
- **THEN** the confirm button stays off until a PIN is typed, and the PIN is sent

### Requirement: A dialog draws the board's choice rows, plain checkbox and spacing

A cards field SHALL pass its `layout` (`rows` or `cards`), a numeric `columns` and `hideLabel` to `CnChoiceCards`. A
checkbox field with `look: 'plain'` SHALL be drawn without the tinted box. A numeric `gap` SHALL set the room between the
dialog's parts in px. Without these keys the dialog SHALL draw as before.

#### Scenario: Board DqZaakSamenwerken

- **GIVEN** a cards field with `layout: 'rows'`, `columns: 2`, `hideLabel: true`, a checkbox field with `look: 'plain'`
  and `gap: 16`
- **WHEN** the dialog opens
- **THEN** Share and Hand over stand as two rows side by side without a visible label, the checkbox has no tinted box and
  the parts stand 16px apart

### Requirement: The done text names what was chosen

The done text SHALL be filled from the sent values (`{fields.<key>}`), the entry a select field's `optionsSource` gave for
the chosen option (`{chosen.<field>.<path>}`), the record and `{objectId}`; when it does not fill it SHALL be shown as
written. A request body SHALL read `{chosen.<field>.<path>}` and `{objectId}` too.

#### Scenario: The toast names the organisation

- **GIVEN** a `doneText` "The case is shared with {chosen.organisation.name}." and an organisation chosen from an
  `optionsSource`
- **WHEN** the act runs
- **THEN** the dialog says "The case is shared with Utrecht."

### Requirement: The dialog can close once the act ran

With `closeOnDone: true` the dialog SHALL, once the act ran, refresh the page, emit `done`, show the done text as a
success toast and emit `close`, rather than showing the done text in the dialog. A failed act SHALL show the server's
`message` or `error`, else the request's or `confirm`'s `errorText`, else the library's sentence.

#### Scenario: Shared, said and closed

- **GIVEN** `closeOnDone: true`
- **WHEN** the act runs
- **THEN** a success toast says the done text and the dialog emits `close`

#### Scenario: A failure the server does not word

- **GIVEN** `confirm.errorText` "The case could not be shared."
- **WHEN** the request fails without a message
- **THEN** the dialog shows "The case could not be shared."

### Requirement: A manifest configures an action dialog

CnActionDialog SHALL draw, from its `config`: a summary row of the record (from `summary.source` or the `object` prop), groups of facts, a checklist read from `checklist.source` with each item met, not met or unknown, a reason field, and a read-only note, all texts through the host translate. Its confirm SHALL stay disabled until every `checklist.required` item is met, the `permission` source allows the act, and a required reason is given. Confirming SHALL send `confirm.request` (with the reason) or dispatch `confirm.action` (with `{ reason }` as its last argument), then show `doneText`, refresh the page and emit `done`; a refusal SHALL show the server's message. CnAppRoot SHALL offer it as the built-in modal `CnActionDialog` for `open-modal` actions.

#### Scenario: Archive a case

- **GIVEN** an `open-modal` action targeting `CnActionDialog` with dossiq's archive config
- **WHEN** a coordinator opens it on an ended case, gives a reason and presses Archive it
- **THEN** the dialog posts the reason to the archive endpoint and says the case is archived; on a case not ended the button stays disabled and the checklist says to finish the case first
