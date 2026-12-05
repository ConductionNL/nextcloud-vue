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

### Requirement: A section declared as fields reads and saves the app's settings

`CnSettingsFieldsSection` SHALL read `url` (default `/apps/<appId>/api/settings`), take each field's value from the answer (at `valuesPath` when set; a dotted key reads a nested value), and draw the fields with `CnSettingsField` in `columns` columns (1 to 3, stacked in a narrow card; a `wide` field spans them). Every field SHALL have a visible label tied to its control; a select SHALL be labelled through NcSelect's `inputLabel`.

#### Scenario: Opening the section

- **GIVEN** a section with the fields baseUrl, apiKey (secret) and mode (select)
- **THEN** it reads `/apps/myapp/api/settings` and shows the address and the mode, and not the key

### Requirement: One save per section with a dirty state

The section SHALL have one Save button, enabled only while a field differs from what was loaded or last saved, with "Unsaved changes" beside it. Save SHALL send the changed fields, one request per save target carrying that target's fields (fields without their own target to `saveUrl`, default `url`, with `saveMethod`, default `PUT`), then say "Saved." as a status message, or why a target did not save as an alert (naming its fields when there are several targets), and emit `saved` or `save-error`. A target that failed SHALL keep its fields unsaved.

#### Scenario: Changing the address

- **WHEN** the administrator changes the address and presses Save
- **THEN** one PUT carries the address and the section reads "Saved."

### Requirement: A failing field says why

Before sending, Save SHALL check `required`, `pattern` (with `patternMessage`), and a number's `min` and `max`. A failing field SHALL carry `aria-invalid`, show its message in place of its hint, tied to the control with `aria-describedby`; the first failing field SHALL take focus and nothing SHALL be sent.

#### Scenario: An address without https

- **GIVEN** `pattern: "^https://"` and `patternMessage: "Starts with https://"`
- **WHEN** the address is `http://plain.example` and Save is pressed
- **THEN** the field reads "Starts with https://" and no request is made

### Requirement: A secret is replace-only

A `secret` field SHALL never show the stored value. When the settings hold one, its input SHALL say "Stored. Type a new value to replace it."; it SHALL be sent only when something was typed, and SHALL be empty again after a save. A required secret that is stored SHALL pass the check.

#### Scenario: Replacing the API key

- **WHEN** the administrator types a new key and saves
- **THEN** the key is sent once and the input is empty and says it is stored

### Requirement: A field can read and save elsewhere

A field with its own `url` SHALL be read from that endpoint, at its `valuePath` (default its key), and saved to its `saveUrl` (default that `url`) with `saveMethod` (default `POST`) under `saveKey` (default its key). `saveParams` SHALL be merged into the body of its target's request, and a target under `/ocs/` SHALL be requested outside `index.php` with the `OCS-APIRequest` header. Each distinct read target SHALL be read once. When a field's own target cannot be read, the field SHALL say so and be left out of the save, and the rest of the section SHALL work.

#### Scenario: A brand card over two apps

- **GIVEN** the organisation name read from and saved to the theming app, and the app name from the app's own settings
- **WHEN** both change and Save is pressed
- **THEN** one request goes to the theming app with `{ name }` and one to the app with `{ appName }`

### Requirement: An image field uploads at once

An `image` field SHALL show the image at its value's url, or up to two initials (`initials`, or the value of the `initialsFrom` field) when there is none, labelled by its label. Its button SHALL upload a chosen file at once as multipart form data to `uploadUrl` (the file under `uploadField`, default `image`, plus `uploadParams`), take the new url from the answer at `uploadValuePath` (or `previewUrl` with a cache buster), and show it. An image SHALL not be part of Save, and an upload failure SHALL say why under the field.

#### Scenario: Another logo

- **WHEN** the administrator uploads a logo
- **THEN** it is posted with `key=logo` and the tile shows the new logo

### Requirement: A field can depend on another

A field with `visibleWhen` (`{ key, equals?, notEquals?, in?, empty? }`, or a list of them that must all hold) SHALL show only while its condition holds over the form and the values the section read. A hidden field SHALL not be checked on save. A `default` SHALL stand in for a stored value that is missing or empty. A switch SHALL read `1`, `true`, `yes` and `on` as on and SHALL save its `trueValue`/`falseValue` when declared. A `radio` field SHALL offer its options as radio buttons, each with its `description` under it. A `lines` field SHALL edit a list one entry per line and SHALL save it without empty lines or repeats, as JSON text with `saveAs: 'json'`. A secret with `setKey` SHALL say it is stored from that key.

#### Scenario: A model address only for a cloud model

- **WHEN** the model type is `local`
- **THEN** the field with `visibleWhen: { key: 'modelType', equals: 'cloud' }` is not drawn and not checked

#### Scenario: A stored "0" is off

- **WHEN** the server answers `'0'` for a switch with `trueValue: '1'` and `falseValue: '0'`
- **THEN** the switch is off, and switching it on saves `'1'`

### Requirement: A status note and an action sit between the fields

A `status` field SHALL draw a read-only note: its `text`, or its `textMap` entry for the value read at its key (`*` for any other value), with `{name}` filled from the form and the values read, in the `tone` or `toneMap` tone; an empty text SHALL hide it. A `heading` field SHALL draw a subheading. An `action` field SHALL draw a button that posts its `send` fields to its `url` and shows the answer's sentence at `resultPath` (an error when `okPath` reads false, and the server's own sentence when the request fails), or with `fill` SHALL put a random hexadecimal value in that field. None of the three SHALL be saved. A section SHALL show `savedMessage` after a save, read its values again with `reloadAfterSave`, save each change at once with `autoSave`, and draw no card with `bare`. A refused save SHALL show the body's `message` sentence over its rule code.

#### Scenario: A test that fails says why

- **WHEN** the administrator presses "Test connection" and the server answers `{ healthy: false, message: 'Model not reachable' }`
- **THEN** the field shows "Model not reachable" as an error note

#### Scenario: An unusable account is reported

- **WHEN** the section reads `{ usable: false, reason: 'disabled' }`
- **THEN** the status note with `textMap.disabled` shows, as a warning
