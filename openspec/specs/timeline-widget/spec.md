# timeline-widget Specification

## Purpose

TBD - created by archiving change board-timeline-add-note-outlined. Update Purpose after archive.

## Requirements

### Requirement: The board look draws the add-note button outlined at 40px

In the board look the timeline widget's add-note button SHALL be the outlined 40px control; the Nextcloud look SHALL
keep the primary button.

#### Scenario: PqOrganisatie Activiteit

- **THEN** "Notitie toevoegen" beside the note field is outlined and 40px tall

### Requirement: The read view can draw its events as a feed

With `layout: 'feed'` each event SHALL be one row: a round icon (the event's icon, else a generic one), a meta line of the moment, the kind and the author separated by " · ", and the text. The moment SHALL name day and short month, the time unless the source value is a calendar day, and the year only when it is not the current year. A detail that differs from the text SHALL stand under it. Type chips SHALL be pills; the chosen one filled and pressed.

#### Scenario: a contact moment in the client's activity
- **GIVEN** a contact moment on 2 October at 09:30 by Fatma Yildiz
- **THEN** its row reads "2 okt, 09:30 · contactmoment · Fatma Yildiz" above the text

### Requirement: The read view can take a note

With `composer` (`{ placeholder, label, submitLabel }`) and a known record, the read view SHALL draw a note box with a submit button above the list. Submitting SHALL write the text as an OpenRegister note on the record, empty the box, announce `cn:timeline:changed` and read the timeline again. A note that is not saved SHALL keep its text and say so. An empty box SHALL not submit. The read view SHALL read again when `cn:timeline:changed` names its record from elsewhere.

#### Scenario: an internal note on a client
- **WHEN** the user types a note and presses "Notitie toevoegen"
- **THEN** the note is posted to `/objects/{register}/{schema}/{id}/notes` and the feed reads again

### Requirement: An email can be linked from a card header

A widget header action SHALL dispatch with the record as token context, so a `navigate` target fills `@object.<field>` inside its URL. `CnEmailLinkDialog` (`register`, `schema`, `objectId`) SHALL open the Mail picker and link the picked message to the record; an already linked message counts as linked. After a link it SHALL announce `cn:timeline:changed` and close; a failed link SHALL say so and stay open.

#### Scenario: Compose in Mail
- **GIVEN** a header action `navigate` to `/index.php/apps/mail/compose?uri=mailto:@object.email`
- **WHEN** the user presses it on a client with e-mail s.devries@example.nl
- **THEN** Mail opens its composer to that address

### Requirement: The audit trail source reads OpenRegister's route

With `auditTrail: true`, the widget MUST request `/api/objects/{register}/{schema}/{id}/audit-trails`.

#### Scenario: The audit trail loads

- GIVEN a timeline widget with `auditTrail: true` on an object
- WHEN it loads
- THEN it requests `…/audit-trails`
- AND the changes appear as events, not as a failed source

### Requirement: A list on the object becomes dated events

A `lists` entry `{ field, dateField, labelField?, label?, detailField? }` MUST turn every entry of the list at `field` that has a date at `dateField` into one event, labelled by its `labelField` value (else `label`), with `detailField` as the line under it. Entries without a date add nothing.

#### Scenario: A status history shows with its reasons

- GIVEN an object whose `statusHistory` holds two dated entries and one without a date
- WHEN the widget lists `statusHistory`
- THEN two events appear, labelled by status, each with its reason

### Requirement: A timeline can read an app endpoint with type chips

A timeline's `endpointSource` SHALL read its endpoint for the record, a page at a time, and show each item as an event with its label, its detail cut at 120 characters, and a meta line of its type label and author. "Load more" SHALL read the next page while there is one. With `typeChips`, All and one chip per type SHALL be drawn as pressed toggles; a chip SHALL send its type and read from the first page. A failed read SHALL say that the activities could not load.

#### Scenario: Only the tasks
- **WHEN** the user presses the Tasks chip
- **THEN** the endpoint is read with `types[]=task` from page 1

### Requirement: A timeline says what will appear when it is empty

`content.emptyText` SHALL replace the default empty sentence, translated.

#### Scenario: an empty client history
- GIVEN a client without activities and `emptyText` "Activities will appear here once ..."
- THEN the timeline reads that sentence

### Requirement: An endpoint event can carry the icon of its channel or type

With `endpointSource.icons`, each event SHALL show the icon its value at `path` maps to, else the icon of its type.

#### Scenario: a phone call and a task
- GIVEN a contact moment by phone and a task
- THEN the call shows a phone icon and the task a check icon

### Requirement: A label can name the record a reference points at

The timeline SHALL read `content.resolve` (`{ <field>: { register?, schema, labelField? } }`) and SHALL fill a label's
`{object.<field>}` with the label of the record the field's id points at. While that label is not known, or cannot be
read, the token SHALL read the id.

#### Scenario: Board PqEvenement

- **GIVEN** an event whose `campaign` is the id of the campaign "Warmtenet Oost 2026"
- **WHEN** the history words its creation "Event created in campaign {object.campaign}" with `resolve.campaign`
- **THEN** it reads "Event created in campaign Warmtenet Oost 2026"

### Requirement: A list entry's value reads in words

A `lists` entry SHALL accept `valueLabels` (`{ <value>: <label> }`). An entry whose `labelField` value is a key of
`valueLabels` SHALL be labelled by that label. Any other entry SHALL keep its stored value as its label.

#### Scenario: Board PqAfspraak

- **GIVEN** a booking whose `statusHistory` holds `{ status: "confirmed", changedAt }`
- **WHEN** the timeline lists it with `labelField: "status"` and `valueLabels: { "confirmed": "Status: Confirmed" }`
- **THEN** the event reads "Status: Confirmed" (in Dutch "Status: Bevestigd")

#### Scenario: A value without words

- **GIVEN** the same list with an entry whose status is "no-show" and no `valueLabels` key for it
- **THEN** the event reads "no-show"

### Requirement: A timeline widget shows an object's dated events in order

The library SHALL register a `timeline` widget type for the detail-page
surface and as a v2 built-in, rendered by `CnTimelineWidget`. It SHALL read
the object from explicit props, then the detail page's object context, then
`content`, and fetch the object itself when only its id is known.

It SHALL build events from `content.fields` (date properties, dotted paths
allowed), `content.related` (related objects whose `field` holds this
object's id, dated by `dateField`), `content.auditTrail: true` (the object's
audit trail) and `content.timeline: true` (OpenRegister's timeline). Events
SHALL be shown oldest first, or newest first with `order: "desc"`. A field
without a date SHALL produce no event. A moment after now SHALL be marked
"Upcoming" in text. A source that fails to load SHALL be named in a warning
while the other sources still render.

#### Scenario: A booking's milestones in order

- **GIVEN** a booking with `@self.created`, `confirmationSentAt`, `depositClearedAt`, `startsAt` in the future and `endsAt` in the future
- **WHEN** the timeline widget renders with those five fields
- **THEN** it SHALL list them oldest first
- **AND** Starts and Ends SHALL be marked Upcoming

#### Scenario: Related payments join the same order

- **GIVEN** `related: [{ schema: "payment", field: "booking", label: "Payment received" }]`
- **WHEN** the widget loads
- **THEN** it SHALL `GET /apps/openregister/api/objects/{register}/payment?booking=<id>`
- **AND** each payment SHALL appear at its creation moment between the other events

#### Scenario: A failed source is named

- **GIVEN** `auditTrail: true` and the audit trail request fails
- **THEN** the widget SHALL show a warning naming the changes as missing
- **AND** SHALL still list the field events

### Requirement: A timeline says what an audit entry changed in words

The timeline widget SHALL word an audit entry by `changeLabels` (the first rule whose field the entry changed) or else
`actionLabels`, the label translated and filled with `{actor}`, `{state}`, `{changed.<key>}`, `{changed.<key>.old}` and
`{object.<path>}`, as the History card does. It SHALL leave out the entries `excludeActions` and `excludeActors` name, and
with a positive `limit` SHALL show only that many events after sorting.

#### Scenario: Board PqEvenement

- **GIVEN** an event whose trail holds its creation, a read, and an update of `capacity` from 60 to 80
- **WHEN** the timeline declares `excludeActions: ["read"]` and a change label for `capacity`
- **THEN** it reads "Places raised from 60 to 80" and "Event created", and no read

### Requirement: A related record's event can name the record

A `related` entry whose `label` holds `{path}` tokens SHALL be translated and filled from each row, without the title
line under it. A `related` entry with `when` SHALL keep only the rows its local condition holds for.

#### Scenario: The waiting list

- **GIVEN** two registrations, Joke van Dam on the waiting list and Sanne de Vries confirmed
- **WHEN** the related entry reads "{name} is on the waiting list" with `when` status waitlist
- **THEN** the timeline holds "Joke van Dam is on the waiting list" only
