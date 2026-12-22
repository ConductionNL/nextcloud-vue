# data-widget Specification

## Purpose

A record's facts can read as the form the board draws.

## Requirements

### Requirement: A data card can draw its values as inputs with a hint

A data widget with `fieldLook: "input"` SHALL draw each value as an input box under its label, and a click SHALL still
edit the field in place. A field whose override has a `hint` SHALL show it, translated, as a muted line under the value.

#### Scenario: Board PqOfferte

- **GIVEN** the quote's title with the hint "Printed on the PDF"
- **WHEN** the Quote card draws its fields with `fieldLook: "input"`
- **THEN** the title reads in an input box with "Staat op de pdf" under it, and a click edits it

### Requirement: A data widget field can read a date the board way

A data widget field override with `format: 'date'` SHALL show the board's short date, and `format: 'date-long'` SHALL show it with the year.

#### Scenario: case data
- **THEN** Startdatum reads "3 okt 2026"

### Requirement: A term reads in words with its extension

A data widget field or a facts entry with `format: 'duration'` SHALL show a one-unit ISO-8601 period in words, reading a whole number of weeks given in days as weeks. With `extendBy`, an extension period the object holds SHALL follow as "{term}, extendable by {extension}", with the extension's unit left out when it matches the term's. A value that is not a one-unit period SHALL be shown as stored.

#### Scenario: a Woo term
- **GIVEN** a case with statutoryTerm `P28D` and statutoryExtension `P14D`
- **THEN** the row reads "4 weken, te verdagen met 2"

#### Scenario: no extension
- **THEN** the row reads "4 weken"

### Requirement: A field can name its empty value

The data widget SHALL show `overrides[key].emptyValue`, translated, for a field whose value is null, undefined, empty or
false, and SHALL show a filled value as before.

#### Scenario: nobody handed on
- **GIVEN** `overrides.handoverTo.emptyValue` "Nobody" and no `handoverTo`
- **THEN** the cell reads "Niemand" to a Dutch reader

### Requirement: The board look keeps a single column

In the board look the data widget SHALL lay out one column when `columns` is 1, and fit 200px columns otherwise.

#### Scenario: seats card
- **GIVEN** a seats card with `columns: 1`
- **THEN** its pairs stand one under the other

### Requirement: an extended relation shows its name

When a relation field's value is the referenced object inline (the page read
its object with `_extend[]=<field>`), CnObjectDataWidget MUST show that
object's display name, keyed by its `@self.id` or `id`, without reading it
again, and MUST NOT render the object itself.

#### Scenario: PqContactpersoon client field
- GIVEN a contact read with `_extend[]=client`, its `client` the client object
- WHEN the contact details render
- THEN the Client field reads the client's name, e.g. "Sportclub Zuiddrecht 1958"

### Requirement: An image field holding a file shows the file

An image field in the data widget SHALL take its picture from the value: a string as stored, a file object's `downloadUrl`, `accessUrl` or `url` (in that order), or the first file of a list. A value that gives no URL SHALL NOT render an image.

#### Scenario: a map picture uploaded as a file
- **GIVEN** a map object whose `image` holds `{ id: 122, downloadUrl: '/index.php/apps/openregister/api/files/122/download' }`
- **THEN** the data widget's image row shows `<img src="/index.php/apps/openregister/api/files/122/download">`

#### Scenario: a picture stored as a URL
- **GIVEN** a record whose `photo` is `https://example.org/a.png`
- **THEN** the image row shows that URL

### Requirement: A related record is read once per page open

When several data widgets on a page, or a data widget and the detail page's visibility rows (`visibilityContext`), name the same related record (the same register, schema and id), the library SHALL send one read for it and give every reader the same answer. An answered read SHALL be shared for 30 seconds; after that the next widget reads it again. A failed read SHALL NOT be shared: the next widget that needs the record SHALL read it again.

#### Scenario: Five cards name the same case type

- GIVEN a detail page with five data widgets whose record points at case type `type-1`
- WHEN the page opens
- THEN one GET `/apps/openregister/api/objects/{register}/caseType/type-1` is sent
- AND every widget shows the case type's name

#### Scenario: The schema named by slug and by id

- GIVEN a visibility row reads case type `<uuid>` as `dossiq/caseType/<uuid>` and a data widget reads it as `dossiq/43/<uuid>`
- WHEN the page opens
- THEN one read is sent: a record whose id is a UUID is shared by that UUID, whatever names its register and schema
- @e2e exclude {request shape; covered by tests/utils/readRelatedOnce.spec.js}

#### Scenario: A failed read is tried again

- GIVEN the read of a related record failed for the first widget
- WHEN a second widget needs the same record
- THEN the second widget sends its own read

#### Scenario: The visibility rows and a card name the same case type

- GIVEN a detail page whose `visibilityContext` reads the case type and a data card that names it
- WHEN the page opens
- THEN the case type is read once for both

#### Scenario: The object store and a card read the same record

- GIVEN the object store fetches record `<uuid>` by id (no `_extend`) while a data card names the same record, in either order
- WHEN the page opens
- THEN one read is sent: the card joins the store's read, or the store joins the card's read while it runs and caches its answer
- AND the store never takes an answer that has already settled (it may predate a write), and a store write forgets every shared read
- @e2e exclude {request shape; covered by tests/store/useObjectStoreSharesRelatedRead.spec.js}

### Requirement: A list-of-objects table fits its value cell

The data widget's table for a list of objects SHALL wrap its cells and SHALL NOT be wider than its value cell, also
when an ancestor sets `white-space: nowrap`.

#### Scenario: Messages with a timestamp

- **GIVEN** a ticket whose messages have a long text and a `createdAt` timestamp, in a narrow value cell under a `nowrap` ancestor
- **WHEN** the card renders
- **THEN** the table ends inside its value cell and the card does not overflow

### Requirement: A duration in hours or minutes reads in words

A field shown with `format: "duration"` SHALL read a one-unit time of hours or minutes in words, in the reader's
language. A period of more than one unit SHALL show as stored.

#### Scenario: A six-minute call

- **GIVEN** a contact moment whose duration is `PT6M`
- **WHEN** a Dutch reader opens it
- **THEN** Duur SHALL read "6 minuten"

### Requirement: A tags field can read as pills to remove and add

A field with `overrides[key].widget: "tags"` and `tagPills: true` SHALL read as one pill per tag. While the field is editable each pill SHALL carry a remove button (aria-label "Remove {label}") that saves the field without that tag at once, and an add button (`addTagLabel`, default "+ Label") SHALL open the tags editor. A read-only field SHALL show the pills only. The field's `hint` SHALL stay under the value. Without `tagPills` the field SHALL read as before.

#### Scenario: remove a tag pill

- **GIVEN** an editable field with `widget: "tags"` and `tagPills: true` holds two tags
- **WHEN** the user presses the remove button of one pill
- **THEN** the field is saved at once without that tag, and the add button still opens the tags editor
