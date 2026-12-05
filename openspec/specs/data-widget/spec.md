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
