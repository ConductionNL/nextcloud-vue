# settings-form

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [abstract-settings-form-file](../../changes/archive/2026-12-05-abstract-settings-form-file/), [abstract-settings-form](../../changes/archive/2026-12-05-abstract-settings-form/)

## Purpose

Let a settings form take a file reference from Nextcloud's file picker.

## Requirements

### Requirement: A file field takes a file from the Nextcloud picker

A `settings-form` field with `type: "file"` SHALL show the name of the stored file (or its `placeholder`) beside a
button that opens Nextcloud's file picker, filtered by `picker.mimeTypes` and started at `picker.startAt`, and SHALL
write the chosen file to the field through `picker.valueTemplate` (`{path}`, `{fileid}`, `{name}`; default `{path}`).
A closed picker SHALL change nothing.

#### Scenario: Logo kiezen uit media

- **GIVEN** a logo field limited to SVG and PNG
- **WHEN** the person chooses `/Media/nieuw.png`
- **THEN** the field shows "nieuw.png" and the form's next save sends the reference

### Requirement: A file field can be emptied

A file field with a value SHALL show a remove button; removing SHALL empty the value, and the form's save SHALL send
null for it.

#### Scenario: Logo verwijderen

- **WHEN** the person removes the logo and saves
- **THEN** the PATCH carries `logo: null`

### Requirement: A settings form draws the configured fields of the current object

The `settings-form` widget SHALL draw one control per `content.fields` entry, valued from `objectData[key]`, in a grid
of `content.columns` (1 or 2, default 2) with a label and an optional hint under the control. Field types SHALL be
text, textarea, select, switch and number; an unknown type SHALL draw as text.

#### Scenario: A portal's details

- **GIVEN** fields title, tagline, slug (with a hint) and kind (a select)
- **WHEN** the widget renders
- **THEN** title and tagline share a row, the slug hint shows under its input, and the select holds the stored kind

### Requirement: A settings form saves only what changed

A save SHALL PATCH only the fields whose value differs from the last saved values, SHALL send numbers as numbers and an
emptied value as null, and SHALL move the last saved values forward on success. With nothing changed it SHALL send no
request. A refused PATCH SHALL show the server's message and keep what was typed.

#### Scenario: Back to the loaded value

- **GIVEN** the title was changed and saved
- **WHEN** the person edits it back to the value the page loaded with and saves
- **THEN** a PATCH with the title is sent

### Requirement: A settings form validates before any write

`required`, `min`, `max`, `pattern` SHALL be checked before any request; a failing field SHALL show its message and no
request SHALL be sent.

#### Scenario: A bad address

- **WHEN** the slug does not match its pattern
- **THEN** the patternMessage shows under the field and nothing is written

### Requirement: A settings form field can pick an object

A settings-form field of type `reference` SHALL list the objects of its `register` and `schema`, and on Save SHALL
store the chosen object's reference as a string in the format of `valueTemplate` (the id when absent). A stored value
that is none of the listed objects SHALL stay selectable unchanged. The field SHALL be part of the form's one Save.

#### Scenario: A logo from the assets

- **GIVEN** a field `{ key: "logo", type: "reference", register: "portaliq", schema: "asset", valueTemplate: "openregister://{register}/{schema}/{id}" }` and a stored URL
- **WHEN** the person chooses the asset "Woordmerk" (id a-2) and saves
- **THEN** one PATCH sends `logo` "openregister://portaliq/asset/a-2"

#### Scenario: Nothing chosen

- **WHEN** the person opens the form and saves without choosing
- **THEN** the stored URL is still selected and nothing is sent

### Requirement: A reference field can also take a typed value

A `reference` field with `free: true` SHALL draw a labelled text input (`freeLabel`) under the picker. It SHALL show the
value the form holds when that value is not one of the objects, and be empty otherwise. Typing SHALL set the field's
value (trimmed), saved in the form's one Save. With `freePattern`, a typed value that does not match SHALL be refused
with `freePatternMessage` before any write; a picked object SHALL NOT be checked against it. Without `free` the field
SHALL render as before.

#### Scenario: A logo URL

- **GIVEN** a logo field with `free: true`
- **WHEN** the person types `https://example.nl/logo.svg` and saves
- **THEN** the form PATCHes `{ logo: "https://example.nl/logo.svg" }`

### Requirement: A reference field's filter can name the record being edited

A `reference` field's `filter` values `@objectId` and `@object.<field>` SHALL resolve to the edited record's id and that
field's value before the list is read. While a token has no value on the record the list SHALL NOT be read; when the
record changes the resolved query the list SHALL be read again, and never twice for the same query.

#### Scenario: The logos of this portal

- **GIVEN** a logo field with `filter: { "portal": "@objectId" }` on portal `p-1`
- **WHEN** the form loads
- **THEN** the list is read with `portal=p-1`

#### Scenario: The record arrives later

- **GIVEN** `filter: { "organisation": "@object.organisation" }` and a record without `organisation`
- **WHEN** the record gains `organisation: "org-7"`
- **THEN** the list is read once with `organisation=org-7`

### Requirement: A settings form's field is 40px tall under Nextcloud's core input rule

A CnSettingsFormWidget text field or select SHALL be as tall as `--cn-board-control-height` (40px), also where
Nextcloud's core stylesheet sets a text input's height.

#### Scenario: PtPortalInstellingen

- **GIVEN** the portal settings form
- **THEN** "Naam van de portal" is 40px tall
