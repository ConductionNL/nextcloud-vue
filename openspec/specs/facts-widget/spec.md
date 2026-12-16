---
status: reviewed
---

# Facts widget Specification

**Archived changes**: [abstract-facts-widget](../../changes/archive/2026-12-05-abstract-facts-widget/)

## Purpose

CnFactsWidget draws a card of labelled facts read from an object, one entry per row, in the board look.

---

## Requirements

### Requirement: A facts row can be one line across both columns

A facts row with `inline: true` SHALL span both grid columns as one line: the label, the value and the value's buttons,
side by side. The other rows SHALL keep the label and value columns.

#### Scenario: DqContact Identiteit

- **GIVEN** Sanne de Vries' masked BSN with "Tonen"
- **THEN** "BSN", "*****4001" and "Tonen" share one line, above the "Geheimhouding" and "Bron" rows

### Requirement: A facts entry can write a date with the month spelled out

A facts entry or part with `format: "longdate"` SHALL show its date as day and full month, adding the year only
outside the current year.

#### Scenario: DqContact Historie

- **GIVEN** a record last changed on 3 October of this year
- **THEN** the part reads "3 oktober"

### Requirement: A line can join the line before it

A facts `line` or `text` with `joinPrevious: true` SHALL be written on after the line or text just before it, as one
paragraph, separated by `joinSeparator` (a space by default). With no line or text before it, it SHALL stand on its own.

#### Scenario: Sanne has a last contact

- **THEN** "Bereikbaar via" reads one paragraph: "Laatst contact op 14 oktober, via e-mail. Telefoon en e-mail staan niet in de basisregistratie."

#### Scenario: No contact moment yet

- **THEN** the card still reads "Telefoon en e-mail staan niet in de basisregistratie."

### Requirement: A board list's empty sentence is 14px muted

In the board look, a record list's empty sentence on a detail page SHALL be 14px, muted, on the normal line height.

#### Scenario: DqSociaalDomein Andere zaken van dit huishouden

- **THEN** "Geen andere zaken in dit huishouden die u mag zien" starts about 31px under the card title (probed 31.8; it was 33.8)

### Requirement: A text joined with a line break keeps the break

A `text` entry joined on with `joinSeparator: "\n"` SHALL show the break, so two lines read as one block without the gap between entries.

#### Scenario: DqOrganisatie KvK en adres

- **THEN** "Oosthavenweg 12" and "2999 AJ Zuiddrecht" are two lines of one block, 22px apart

### Requirement: A masked fact can be revealed by the server

A masked facts entry with `reveal: { url, path? }` SHALL fetch the value from `url` when the reader presses Show,
without a cache, and SHALL show that value; when the read fails it SHALL keep the mask and say the value could not
be shown.

#### Scenario: DqContact BSN

- **GIVEN** the Identity card's BSN row reads "*****7609" with reveal url `.../brpPerson/@objectId?_reveal=citizenServiceNumber`
- **WHEN** the reader presses Tonen
- **THEN** the widget requests that url and shows "123457609"

### Requirement: A facts row can take its label from the record or its context

A facts row with `labelPath` SHALL be labelled by the text at that path on the record or on the page's `@context`
records, and by its `label` when that path holds no text.

#### Scenario: DqSociaalDomein

- **GIVEN** a Jeugdwet case whose case type sets `handlerLabel: "Regisseur"`
- **THEN** the report card's handler row reads "Regisseur: Fatma Kaya"
- **AND** on an objection case without `handlerLabel` it reads "Behandelaar"

### Requirement: A facts widget draws configured fields of the current object

The `facts` widget type SHALL render `content.fields[]` in order, reading each
`path` off the current detail-page object. An entry with a `label` and no `as`
SHALL be a label/value row; consecutive rows SHALL form one two-column list
with the label in `--color-text-maxcontrast`. `as: "title"` SHALL draw a bold
line that links when it has a `route`; `as: "line"` SHALL draw a muted line,
joining `parts` with `separator` (default " · ") and dropping empty parts;
`as: "pill"` SHALL draw a CnStatusBadge in `variant` / `variantMap[raw]`
(an unknown variant falls back to `default`). `format` SHALL be `text`,
`date`, `date-long` or `list`; `map` SHALL turn a raw value into a label.
Labels, map values, the link label and the empty text SHALL go through the
host translate function.

#### Scenario: A portal's domain card

- **GIVEN** a portal with two `domains[].hostname` and `locales: ["nl"]`
- **AND** fields `{ path: "domains", label: "Domein", format: "list", itemPath: "hostname" }` and `{ path: "locales", label: "Taal" }`
- **WHEN** the widget renders
- **THEN** it shows one list with "Domein: zuiddrecht.nl, www.zuiddrecht.nl" and "Taal: nl"

#### Scenario: An empty value drops its entry

- **GIVEN** a field whose value is empty and `hideEmpty` not set to false
- **WHEN** the widget renders
- **THEN** the entry is not drawn, and with no entry left the widget shows `emptyText`

### Requirement: A facts widget can read one other object

With `content.source` `{ register, schema, id }` the widget SHALL read that
OpenRegister object, `id` resolved through the shared filter tokens; with
`{ url }` it SHALL resolve tokens inside the url as an endpoint source does.
While a token stays unresolved it SHALL send no request and show the empty
text. A failed read SHALL show one quiet line, not the error text. Routes and
the link SHALL take `@source.<field>`; one whose token does not resolve SHALL
be left out.

#### Scenario: The case a task belongs to

- **GIVEN** a task with `case: "c-9"` and source `{ register: "dossiq", schema: "case", id: "@object.case" }`
- **WHEN** the widget renders
- **THEN** it reads `/apps/openregister/api/objects/dossiq/case/c-9`
- **AND** a title with route `{ name: "CaseDetail", params: { id: "@source.id" } }` links to that case

#### Scenario: No case yet

- **GIVEN** a task without `case`
- **WHEN** the widget renders
- **THEN** no request is sent and the empty text shows

### Requirement: A facts widget gets the titled card on a detail page

`facts` SHALL be a content-only catalog type: on a card surface the detail
page host SHALL wrap it in the titled widget card with the manifest title and
icon; in a tab panel it SHALL render bare. It SHALL have no config form.

#### Scenario: A side card

- **GIVEN** a detail page side widget `{ type: "facts", title: "Thema" }`
- **WHEN** the page renders
- **THEN** the card carries the title "Thema" and the facts below it

### Requirement: A facts link's icon sits beside its text in the board look

In the board look, a facts card's link that carries an icon SHALL set the icon beside its text, 10px apart, with the text on the normal line starting 10px under the card title.

#### Scenario: a work instruction
- **THEN** the book icon and "Lees hoe wij dit soort zaken behandelen" share one row

### Requirement: Facts can carry declared actions

A facts widget's `actions[]` SHALL take the entries a detail page's `headerActions` takes and draw them as buttons under
the facts. `@source.<field>` in an action SHALL name a field of the record the facts show, and an action whose token
names an empty field SHALL NOT be drawn. An action's `visibleWhen` SHALL be judged against the record the facts show.
An action with `adminOnly: true` SHALL be drawn for an instance admin only. A page refresh SHALL make the facts read their
source again.

#### Scenario: A failed payment can be tried again

- **GIVEN** facts over a payment whose `status` is `failed`, with a Try again api-call visible while the status is `failed`
- **WHEN** the cashier presses Try again and the payment is now `paid`
- **THEN** the call posts to the payment's own retry url, the card reads the payment again, shows Paid and no Try again

#### Scenario: A reversal is for admins

- **GIVEN** an action with `adminOnly: true`
- **WHEN** a cashier who is not an admin opens the card
- **THEN** the action is not drawn

### Requirement: Facts can show the first match of a query

A `source` with `register`, `schema` and `filter` but no `id` SHALL read the first object that matches the filter in
`sort` order, and SHALL show the empty text when nothing matches. While a filter token is unresolved no request SHALL be
sent.

#### Scenario: The latest count of a shift

- **GIVEN** a shift page and facts with `source { schema: cashDiff, filter: { shift: "@objectId" }, sort: { field: createdAt, dir: desc } }`
- **WHEN** the page opens
- **THEN** the card shows the latest count of that shift

### Requirement: Facts can read an app endpoint

`endpointSource` SHALL take the block a stat or chart tile takes and read the record at its `responsePath`. When
`emptyWhen` names a path whose value is truthy, the card SHALL show its empty text.

#### Scenario: A client's satisfaction

- **GIVEN** facts with `endpointSource { url: "/apps/pipelinq/api/clients/@objectId/satisfaction" }`
- **WHEN** the endpoint answers `{ "empty": true }` and `emptyWhen` is `empty`
- **THEN** the card shows its empty text

### Requirement: Facts can draw the rows the source answers

`rowsPath` SHALL name a list of `{ label, value }` in the record, drawn as rows after the declared fields, an empty value
dropped like any other row.

#### Scenario: What the resident sees

- **GIVEN** a ticket preview whose `bespoke.rows` lists Status and Received
- **WHEN** facts with `rowsPath: "bespoke.rows"` render it
- **THEN** both rows show with the labels the server chose

### Requirement: A facts entry can fill a template

An entry's `template` SHALL fill its `{path}` placeholders from the record and SHALL be empty when every placeholder is
empty. `suffix` SHALL be added to a value that is not empty. `format: "number"` SHALL show a number in the reader's
language with `decimals` fraction digits when set. A pill over a boolean SHALL look its tone up in `variantMap` as
`"true"` or `"false"`, as `map` reads it.

#### Scenario: Stock with its unit

- **GIVEN** a product with `available` 12 and `unit` "pcs", and an entry `{ "label": "Stock", "template": "{available} {unit}" }`
- **WHEN** the facts render
- **THEN** the entry reads "12 pcs"

### Requirement: Facts rows can sit in two columns

With `columns: 2` the facts widget SHALL lay its rows out in two columns with each label above its value, and in one
column below 640px. A row with `parts` SHALL show them joined by its `separator`, and a part that is itself `{ parts,
separator? }` SHALL be joined first. Without `columns` the rows SHALL stay label beside value.

#### Scenario: An address on one row

- **GIVEN** a person with residence street "Parkstraat", number "24", postcode "3421 AB" and city "Zuiddrecht"
- **WHEN** a row joins a street-and-number group, the postcode and the city with ", "
- **THEN** it reads "Parkstraat 24, 3421 AB, Zuiddrecht"

### Requirement: Facts rows can sit in three columns

A facts widget with `columns: 3` SHALL lay its rows out in three columns, each label above its value, and fall back to one column on a phone.

#### Scenario: DqSociaalDomein De melding

- **THEN** Zaaktype, Grondslag and Gemeld door share the first row, and Onderzoek klaar, Regisseur and Gezinsplan the second

### Requirement: A facts entry can show a money amount

A facts entry or a `line` part with `format: "currency"` SHALL show its numeric value as money in the reader's
locale, with `decimals` fraction digits (2 by default). The currency SHALL be the entry's `currency`, else the code in
the record's `currencyField`, else the app's reporting currency, else EUR. A value that is not a number SHALL show as
written. An entry without the format SHALL render as before.

#### Scenario: An invoice total

- **GIVEN** an invoice whose `total` is `1234.5` and a facts entry `{ "path": "total", "label": "Total", "format": "currency" }`
- **WHEN** a Dutch reader opens the invoice
- **THEN** the entry reads "€ 1.234,50"

#### Scenario: The currency of the record

- **GIVEN** the entry declares `currencyField: "currency"` and the record's `currency` is `USD`
- **WHEN** the facts render
- **THEN** the amount is shown in US dollars

### Requirement: A facts entry can count a related list

A facts entry with `countFrom` SHALL show the number of records the named list holds for the given filter, resolved
against the record shown. While the count cannot be read the row SHALL be left out; a count of zero SHALL show.

#### Scenario: Running cases of a case type

- **GIVEN** an entry `{ label: "Running cases", countFrom: { register: "dossiq", schema: "case", filter: { caseType: "@objectId", isFinalStatus: false } } }`
- **THEN** the Gegevens card reads "Lopende zaken 43" when 43 such cases exist

### Requirement: A facts entry can name its empty value

A facts entry with a non-empty `emptyValue` SHALL show that text, translated,
when its own value is empty, and SHALL then be drawn even when the card hides
empty entries. An entry with a value SHALL show its value; `emptyValue` SHALL
NOT get the entry's `suffix`.

#### Scenario: an override nobody set reads "No"
- GIVEN a case without `priorityOverride`
- WHEN the facts card shows `{ "path": "priorityOverride", "label": "Overridden", "emptyValue": "No" }` with `hideEmpty` on
- THEN the row "Overridden" is drawn and reads "No"

#### Scenario: a set override reads its value
- GIVEN a case whose `priorityOverride` is `high`
- WHEN the same entry is shown with `map: { "high": "High" }`
- THEN the row reads "High"

### Requirement: A facts card can take its entries from the page context

A facts card's `fieldsFrom` SHALL name a list of entries on a page context record. When the list holds entries they SHALL be drawn instead of `fields`; otherwise `fields` SHALL be drawn. A template placeholder MAY name a format (`{path:format}`), and `year` SHALL format a date as its year. Two or more pills in a row SHALL be drawn on one line.

#### Scenario: a Woo request
- **GIVEN** a case type whose `requestFields` lists the request's scope, a period pill and a kinds pill
- **THEN** the request card draws those, not the description

#### Scenario: a case type without request fields
- **THEN** the request card draws its own `fields`

### Requirement: Tiles can show figures with a note and a tone

A facts widget with `layout: "tiles"` and `tileStyle: "figures"` SHALL draw each fact as a white tile with a plain
label above a large value. A row with `note` SHALL show the note's parts under its value, and a row with `tone` SHALL
colour its value with the variant of the first entry whose condition the record meets.

#### Scenario: A cash shortage

- **GIVEN** a cash difference of -12,40, 3,0%, outside the margin
- **WHEN** the card lists expected, counted and difference as figures, the difference toned error below zero
- **THEN** the difference reads in red with "3,0%, outside the margin" under it

### Requirement: A notice can depend on the record

A `notice` with `visibleWhen` SHALL be shown only while the record shown meets that condition.

#### Scenario: Within the margin

- **GIVEN** a notice shown when `withinTolerance` is false
- **WHEN** the difference is within the margin
- **THEN** no notice is drawn

### Requirement: A facts card can ask for one value its actions send

A facts widget with `input: { key, label, placeholder }` SHALL draw one labelled text field under the facts, and every
`@input.<key>` in its actions SHALL be replaced by the typed text, or by '' when nothing was typed. An input with `visibleWhen` SHALL be drawn only while the record meets it.

#### Scenario: Reject with a reason

- **GIVEN** a reject action whose payload carries `reason: "@input.reason"`
- **WHEN** the reader types "Recount tomorrow"
- **THEN** the action is sent with reason "Recount tomorrow"

### Requirement: A source's sort names a field

A source read by filter SHALL be read when its `sort.field` starts with "@" (such as "@self.created"): the sort is a
field name, not a token to fill.

#### Scenario: Newest difference first

- **GIVEN** a source on cashDiff filtered on the shift and sorted on "@self.created" descending
- **WHEN** the card loads
- **THEN** it requests the first match with `_order[@self.created]=desc`

### Requirement: An entry can read the page object on a sourced card

A facts entry with `from: "object"` SHALL read its value from the page's object (`objectData`) even when the card
shows a `source` object. Entries without it SHALL read the shown object, as before.

#### Scenario: A client card with the ticket's channel

- **GIVEN** a ticket with channel "Telefoon" whose client has channel "Mijn Zuiddrecht", and a card with the client as source
- **WHEN** one entry reads `channel` with `from: "object"` and another reads `channel` without it
- **THEN** the first shows "Telefoon" and the second "Mijn Zuiddrecht"

#### Scenario: The source finds nothing

- **GIVEN** a facts card with a `source` filtered on the page object, and an entry with `from: "object"`
- **WHEN** the source finds no record
- **THEN** the `from: "object"` entry still shows and the source's entries are left out (DqTenant's Status card for an organisation without a subscription)

### Requirement: A from-object entry resolves its reference from the page object

A facts entry with `from: "object"` and `resolve` SHALL show the label of the reference held by the page's own object, whether or not the card's source finds a record.

#### Scenario: DqSociaalDomein De melding

- **WHEN** the card's source is the family plan and the entry reads the case's `caseType`
- **THEN** Zaaktype reads "Melding Jeugdwet"

### Requirement: A lead can be drawn as a person chip

A facts `lead` with `size` SHALL draw its tile at that size in px; under 32px it SHALL draw the initials at 12px, 8px
from the title, and the title in the normal weight. With `initialsFrom: "title"` the initials SHALL be those of the
title the lead shows, and `tone: "teal"` SHALL draw the tile on the teal tint in the teal ink.

#### Scenario: DqTenant Beheerder

- **GIVEN** a lead with title `{ path: "userRef", format: "user" }`, `initialsFrom: "title"`, `size: 28`, `tone: "teal"`
- **THEN** the card shows a 28px teal tile "MV" 8px from "Marieke Visser" in the normal weight

### Requirement: A facts link can name a count

A facts `link` with `countFrom` SHALL put the total of that list in its label's `{count}`, and SHALL show `fallbackLabel` while the count cannot be read.

#### Scenario: PqContactmoment Klant

- **THEN** the link reads "Klantpagina, 4 eerdere contacten"

### Requirement: A fact can read as a long date with its time

A fact with `format: longdatetime` SHALL write the month out, with the year and the time.

#### Scenario: PqContactmoment Wanneer

- **THEN** it reads "7 oktober 2026, 09:12"

### Requirement: A facts link can take its words from the record

A facts link's `label` and `note` SHALL fill `{path}` and `{path:format}` placeholders from the record the card shows. The `first-segment` and `last-segment` formats SHALL read the first or the last part of a `/`-separated path. A label without placeholders SHALL be translated as before.

#### Scenario: a work instruction
- **GIVEN** a case type whose knowledgeBasePage is "Woo en informatie/Hoe we Woo-verzoeken behandelen"
- **THEN** the link reads "Hoe we Woo-verzoeken behandelen" with the note "Uit Collectives, team Woo en informatie."

### Requirement: A facts part can count a related list

A part of a facts row or line with `countFrom` SHALL show the number of records the named list holds for the given
filter, resolved against the record shown, with the part's `phrase` around it. While any count of the line cannot be
read the line SHALL say nothing; a count of zero SHALL show.

#### Scenario: Signed self-declarations of a tender

- **GIVEN** a row `{ label: "Received", parts: [{ countFrom: <signed bids of this case> }, { text: "of" }, { countFrom: <bids of this case>, phrase: "{n} tenderers, signed" }], separator: " " }`
- **THEN** the card reads "Received 5 of 5 tenderers, signed" when the case has five bids, all signed
- **AND** while either count is unknown the row is left out

### Requirement: A facts part can read the first record of a related list

A part of a facts row or line that declares `firstFrom` (`{ register, schema, filter?, sort? }`) and a `path` SHALL show the value at `path` on the first record of that list, taken in the order `sort` names (`dir` `desc` unless `asc`), formatted and resolved as any path part. Tokens in the filter SHALL resolve against the record shown. Each list SHALL be read once per card. While the record is not read, when the list is empty and when it cannot be read, the part SHALL be left out and the rest of the line SHALL stand.

#### Scenario: The contract of the latest breach is named
- **GIVEN** a Prestaties row with a part counting the supplier's breached deliveries and a part `{ firstFrom: { schema: supplierDelivery, filter: { supplier: @objectId, slaBreached: true }, sort: { field: deliveredAt, dir: desc } }, path: contract, label: "in contract", resolve: { schema: supplierContract, labelField: reference } }`
- **AND** the supplier's latest breached delivery falls under contract C-2025-014
- **WHEN** the card is drawn
- **THEN** the row SHALL read "1 breach in contract C-2025-014"

#### Scenario: A supplier without breaches
- **GIVEN** that row for a supplier with no breached delivery
- **WHEN** the card is drawn
- **THEN** the row SHALL read "no breaches" with no contract part

### Requirement: A route link keeps its icon

A facts foot link (`content.link`) that names an `icon` SHALL draw it before its label whether the link opens a route, a sidebar tab or an href.

#### Scenario: Cases on the map

- GIVEN a facts card whose link is `{ label: "Cases on the map", icon: "MapMarkerOutline", route: { name: "Cases" } }`
- THEN the link draws the MapMarkerOutline icon before "Cases on the map"

#### Scenario: No icon named

- GIVEN a route link without `icon`
- THEN the link draws no icon

### Requirement: A facts row can link its value to a route

A facts `row` with `route` SHALL draw its value as a link to that route (a masked value stays masked inside it, with its reveal), with `@source.<path>` in its params read from the
record shown. When a param does not fill, the value SHALL stay plain text.

#### Scenario: DqZaaktypeVelden

- **GIVEN** the row "Erft van" with `route: { name: "CaseTypeDetail", params: { id: "@source.caseType.parentCaseType" } }`
- **THEN** the parent's name links to the parent case type's page

### Requirement: Facts can be drawn as tiles

A facts widget with `layout: "tiles"` SHALL draw each fact as a tile of its own: a bordered box with the label in small
caps above the value, the tiles side by side and wrapping onto the next line when there is no room. A fact without a
value SHALL be left out, as in the other layouts. Without `layout` the rows SHALL stay as they were.

#### Scenario: The steps of a journey

- **GIVEN** a journey with a trigger label, a wait and an action, and no condition
- **WHEN** a facts widget with `layout: "tiles"` lists Trigger, Wait, Condition and Action
- **THEN** it draws three tiles, Trigger, Wait and Action, each with its label above its value

### Requirement: Tiles can sit in columns and a tile can span the row

With `layout: "tiles"`, a facts widget MUST set its tiles in `columns` equal columns when `columns` is 2 or more, and a field with `wide: true` MUST span the whole row. Without `columns` the tiles MUST wrap as before.

#### Scenario: a journey's steps

- GIVEN a facts widget with `layout: "tiles"`, `columns: 3` and the fields Trigger, Wait, Condition and Action, Action `wide`
- WHEN it renders
- THEN Trigger, Wait and Condition sit side by side in one row
- AND Action takes the whole next row

### Requirement: A facts title row can take a size

A facts entry drawn `as: "title"` MAY declare `size`, a number of pixels. The title MUST then be drawn at that font size; without `size` it keeps the card's own.

#### Scenario: The Termijn card's figure

@e2e exclude an inline font size asserted on the rendered row by tests/components/CnFactsWidgetTermCard.spec.js; the board measure checks the pixels.
- **WHEN** the Termijn card declares `{ as: "title", path: "slaDeadline", format: "longdatetime", size: 26 }`
- **THEN** the term is drawn at 26px

### Requirement: A facts action can ask for the update right

An action in `actions` or `emptyActions` MAY declare `requires: "update"`. The card MUST leave it out when OpenRegister's caller scope on the page's register and schema does not include update, and MUST draw it while that scope cannot be read. The server MUST remain the authority on the write.

#### Scenario: A reader sees no Termijn instellen

@e2e exclude the scope is mocked; asserted by tests/components/CnFactsWidgetTermCard.spec.js.
- **WHEN** a user whose scope on pipelinq/ticket holds only read opens a request
- **THEN** neither "Termijn instellen" nor "Bestaande zaak koppelen" is drawn

### Requirement: A facts entry can write a moment as today's time or its date

With `format: "today-time"`, a facts entry MUST write a moment from today as its time ("10:24") and a moment on another day as its board date.

#### Scenario: A lookup this morning
- GIVEN a client verified in the BRP today at 10:24
- THEN "Bron" reads "BRP, opgezocht 10:24, vastgelegd"

### Requirement: A facts entry can show a user by name

`format: "user"` on a row or a line part SHALL show the display name of the
Nextcloud user whose id the value holds, looked up once per id through the
shared user name cache. While the name is not known the entry SHALL be empty
(and hidden under `hideEmpty`); a user that cannot be resolved SHALL read as
the id.

#### Scenario: the handler reads by name
- GIVEN a case whose `handler` is `pieter`, whose display name is Pieter Jansen
- WHEN the facts card shows `{ "path": "handler", "label": "Behandelaar", "format": "user" }`
- THEN the row reads "Pieter Jansen"

### Requirement: A resolved value works as a pill

A facts entry with `as: "pill"` and `resolve` SHALL show the resolved label with `map` applied, and SHALL look its
tone up in `variantMap` or `colorMap` by the value of `resolve.toneField` on the referenced object when that is set,
then by the resolved label, then by the stored value. An entry without `resolve` SHALL look its tone up by the stored
value as before.

#### Scenario: A status coloured by its state

- **GIVEN** a task whose `status` is the id of a status object named "In review" with `state` "open"
- **AND** the entry is `{ as: "pill", path: "status", resolve: { register, schema, labelField: "name", toneField: "state" }, colorMap: { open: "warning" } }`
- **WHEN** the card renders
- **THEN** the pill reads "In review" in the warning tone and the id is not shown

#### Scenario: A tone by the resolved label

- **GIVEN** the entry has `resolve` without `toneField` and `variantMap: { "In review": "warning" }`
- **WHEN** the label resolves to "In review"
- **THEN** the pill takes the warning tone

### Requirement: A list fact can write each entry from a template

A facts field whose value is a list MAY carry `itemTemplate`, a field template filled from each entry; the entries SHALL
be joined as a list fact is. `itemPath` SHALL keep working.

#### Scenario: activity codes with their descriptions

- **GIVEN** `activityCodes: [{ code: "81301", description: "Hoveniers" }]` and `itemTemplate: "{code} {description}"`
- **THEN** the fact reads "81301 Hoveniers"
- @e2e exclude {covered by tests/components/CnFactsWidgetItemTemplate.spec.js}
