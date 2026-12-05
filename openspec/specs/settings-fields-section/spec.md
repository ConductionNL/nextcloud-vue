# settings-fields-section Specification

## Purpose

An admin page can declare links into the app, guarded actions, removable
secrets and rows whose values are records.

## Requirements

### Requirement: An action can open a page or ask first

An `action` field with `href` SHALL render a link to that address (with
`target` when given) and SHALL post nothing. An action with `confirm` SHALL ask
the question first and SHALL post only after a yes; closing the question SHALL
count as no. `params` SHALL be sent with the posted fields.

#### Scenario: Rotating a key

- **GIVEN** an action with `confirm: 'Rotate the key?'` and `params: { confirm: 'true' }`
- **WHEN** the administrator presses it and says no, then presses it and says yes
- **THEN** nothing is posted the first time, and `{ confirm: 'true' }` is posted the second time

### Requirement: A stored secret can be removed

A `secret` with `clearable` SHALL offer a "Remove the stored value" switch while
a value is stored. While it is on, the input SHALL be disabled and the section
SHALL be dirty; the save SHALL send `clearKey: true`, or the key with an empty
value when there is no `clearKey`, and the field SHALL then read as not stored.

#### Scenario: Removing a token

- **GIVEN** a stored token with `clearKey: 'clearToken'`
- **WHEN** the administrator switches removal on and saves
- **THEN** the section sends `clearToken: true` and no longer offers removal

### Requirement: Opening hours are a field

A `week-hours` field SHALL draw one row per day of `days` (default Monday to
Sunday, named in the user's language) with an Open switch and, while open, an
opening and a closing time, and hold `{ <day>: { opens, closes } | null }`. A
save SHALL refuse a day that closes before it opens or misses a time.

#### Scenario: Opening on Saturday

- **GIVEN** opening hours with Saturday closed
- **WHEN** the admin opens Saturday and saves
- **THEN** Saturday is saved as 08:00 to 17:00 with the other days unchanged

### Requirement: An action can refresh the section

An action with `reload` SHALL read the section again after it succeeded. An
action's `url` SHALL never be read. A status text SHALL format `{name|date}` as
a date in the user's language.

#### Scenario: Rotating a key shows the new fingerprint

- **GIVEN** a status note on `configured` and a rotate action with `reload`
- **WHEN** the rotation succeeds
- **THEN** the note shows the new fingerprint

### Requirement: A pairs value can be chosen from objects

A `pairs` field with `valueSource { register, schema, labelField }` SHALL draw
each value as a select over those OpenRegister objects (label `labelField`,
value the id), show a stored id no object answers by its id, and say when the
register holds more objects than were read.

#### Scenario: Mapping a rostering group

- **GIVEN** cohorts c1 "Group 1A" and c2 "Group 2B", and a row 1A to c1
- **WHEN** the administrator picks "Group 2B" and saves
- **THEN** the section sends 1A to c2

### Requirement: A field can hold several values

A `checkboxes` field SHALL draw its `options` as checkboxes in a fieldset whose legend is the label, and its value SHALL be the list of checked values in option order. A `select` with `multiple: true` SHALL be a multi-select with the same value. The value SHALL be read from a list, a JSON list or comma text, and saved as a list, or as JSON text with `saveAs: 'json'` or comma text with `saveAs: 'csv'`. A required multi-choice field with nothing chosen SHALL be refused.

#### Scenario: Choosing the search fields

- **GIVEN** a checkboxes field searchFields with name, email and phone, stored as `['email']`
- **WHEN** the administrator also checks name and saves
- **THEN** the section sends `searchFields: ['name', 'email']`

### Requirement: A field can hold key-to-value rows

A `pairs` field SHALL draw one row per stored key, each with a labelled key input, a labelled value input (a number input with `valueType: 'number'`) and a remove button named after the row's key, and an add button under the rows. It SHALL save the rows with a key as one object, or as JSON text with `saveAs: 'json'`, and refuse two rows with the same key with "<label> holds <key> twice.", a key that fails `pattern` with `patternMessage`, and with `valueAbove` a value that is not above it with `valueMessage`.

#### Scenario: Adding an exchange rate

- **GIVEN** rates stored as `{ USD: 0.92 }`
- **WHEN** the administrator adds a row GBP 1.17 and saves
- **THEN** the section sends `rates: { USD: 0.92, GBP: 1.17 }`

### Requirement: A field can edit one key of a JSON setting

A field with `path: '<setting>.<key>'` SHALL read `<key>` inside the setting `<setting>` (an object, or JSON text), and a save SHALL send `<setting>` whole: the value read, with every field of the section whose path lies in it set from the form, as JSON text when it was read as text.

#### Scenario: Changing the low VAT rate

- **GIVEN** `vat_rates` stored as `{"high":21,"low":9,"extra":5}` and fields for high, low and zero (default 0)
- **WHEN** the administrator sets low to 6 and saves
- **THEN** the section sends `vat_rates` as `{"high":21,"low":6,"extra":5,"zero":0}`

### Requirement: A scope field fills the url

A field with `scope: true` SHALL take its `default` until changed, fill `{key}` tokens in the section's `url` and `saveUrl` and in the fields' `url`, `saveUrl` and action urls, and read the section again when it changes. It SHALL never be saved and never make the section dirty.

#### Scenario: Switching tenant

- **GIVEN** url `/apps/myapp/api/tenant-config?tenantId={tenantId}` and a scope select tenantId defaulting to t1
- **WHEN** the administrator picks t2
- **THEN** the section reads `...tenantId=t2` and a save goes to that url

### Requirement: An action says what its answer means

When an action's answer has no sentence at `resultPath`, the section SHALL show `successText`, or `failureText` when `okPath` reads false, with `{name}` filled from the answer.

#### Scenario: Testing a connection that answers a flag

- **GIVEN** an action with `okPath: 'available'`, `successText: 'Reachable at {baseUrl}.'` and `failureText: 'Not reachable.'`
- **WHEN** the endpoint answers `{ available: false }`
- **THEN** the section shows "Not reachable." as an error
