---
status: reviewed
---

# Data table Specification

## Purpose

CnDataTable draws the rows of an index page: columns, row marks, row icons and empty cells.

---

## Requirements

### Requirement: A board table's leading icon sits on a tile

In the board look a table's leading row icon SHALL be drawn as an 18px glyph on a 32px tile with radius 8, toned by
the page's `rowIconTone` (`primary` by default, `teal`, `neutral`), 12px before the next cell's content.

#### Scenario: DqOrganisaties

- **GIVEN** the organisations list with `rowIcon: "Domain"` and `rowIconTone: "teal"`
- **THEN** each row's icon sits on a teal tile and the name starts 12px after it

### Requirement: A board avatar cell draws the initials chip

In the board look an avatar cell SHALL draw the person's initials chip, never the Nextcloud avatar picture, sized by
`widgetProps.size` and toned light primary, or grey with `widgetProps.tone: "neutral"`. A grey chip of 32px or less
SHALL set its initials at 12px, a larger one at 13px. The Nextcloud look SHALL keep the avatar picture.

#### Scenario: DqTaken

- **GIVEN** a task held by pieter (Pieter Jansen), in the board look
- **THEN** the Behandelaar cell reads a "PJ" chip and "Pieter Jansen", with no avatar picture

#### Scenario: PqLeads owner

- **GIVEN** the leads list in the board look, its owner column a grey 28px chip
- **THEN** the owner "JB" chip sets its initials at 12px

### Requirement: A board index column can wrap its value

In the board look, an index table cell SHALL show its value on one line cut with an ellipsis, unless its column sets
`cellClass: "cn-cell--wrap"`; such a cell SHALL wrap its value over as many lines as it needs, breaking inside a word
only when the word alone does not fit.

#### Scenario: DqTaken task title

- **GIVEN** the Tasks index in the board look with `{ key: "title", width: "150px", cellClass: "cn-cell--strong cn-cell--wrap" }`
- **AND** a task titled "Bezwaarschrift aanvullen bij de indiener"
- **THEN** the title shows in full over three lines, not "Bezwaarschrift a..."

### Requirement: An avatar cell holding a user id shows the user's display name

An `avatar` cell with `widgetProps.user: true` SHALL show, beside the picture, the display name of the Nextcloud user
whose id the cell holds. A name read from `widgetProps.nameField` SHALL take precedence. While the display name is
being looked up, and when the id resolves to no name, the cell SHALL show the id. An avatar cell without `user` SHALL
render as before.

#### Scenario: Handler of a task

- **GIVEN** a column `{ key: "assignee", widget: "avatar", widgetProps: { user: true } }`
- **AND** a row whose `assignee` is `pieter`, whose display name is "Pieter Jansen"
- **WHEN** the table renders and the name has been looked up
- **THEN** the cell shows the avatar of `pieter` and the name "Pieter Jansen", not "pieter"

### Requirement: A board index header wraps a label that does not fit

In the board look, an index table header whose label does not fit its column SHALL wrap the label over lines, with
its sort chevron and filter button beside it, and SHALL NOT cut it with an ellipsis. A label that fits SHALL stay on
one line.

#### Scenario: DqOrganisaties

- **GIVEN** the organisations list with its seven columns at 1440px
- **THEN** the headers read "KvK-nummer", "Lopende zaken", "Open tickets" and "Laatste contact" in full, over two lines

### Requirement: A column can put a pill beside a cell's value

A table column MAY declare `pills`, each `{ field, <condition>, label, variant? }` with the row-indicator condition
grammar. For every pill whose condition holds on the row, the cell SHALL draw a status pill with the translated label
and the variant beside its value, on the same line in the board look. A pill whose condition does not hold SHALL NOT
be drawn.

#### Scenario: DqContacten

- **GIVEN** the BSN column with `pills: [{ field: "indicatieGeheim", equals: true, label: "Data protection", variant: "warning" }]`
- **AND** Bram Smit with `indicatieGeheim: true`
- **THEN** his BSN cell reads "*****4054" with the pill "Geheimhouding" beside it

### Requirement: A board head's plain label wraps beside its filter

In the board look, an unsortable head label followed by a filter funnel SHALL wrap by word within the cell less the
funnel's room, with the funnel beside it, so the funnel does not take a line of its own.

#### Scenario: DqOrganisaties

- **GIVEN** the organisations list with the unsortable "Lopende zaken" column filterable
- **THEN** the head reads "Lopende / zaken" with the funnel beside it, and the head row is about 59px

### Requirement: A board title heading starts over the row icon

In the board look, the heading of the column after a leading row-icon column SHALL start over the icon, as the boards
draw the icon inside the title cell.

#### Scenario: DqOrganisaties

- **THEN** "Naam" starts at the icon's x, 76px into the table

### Requirement: An avatar cell in a wrapping column wraps its name and secondary line

A table cell with `cellClass: "cn-cell--wrap"` that renders the avatar widget SHALL let the widget's name and secondary line wrap over lines, without an ellipsis. An avatar cell without `cn-cell--wrap` SHALL keep both on one line.

#### Scenario: a long address under a resident's name
- **GIVEN** a Name column with `widget: "avatar"`, a `secondary` address and `cellClass: "cn-cell--wrap"`, 250px wide
- **WHEN** the address is "Oosthavenweg 12, Zuiddrecht"
- **THEN** the address SHALL read in full over two lines

### Requirement: an empty cell can read a label of its own

A table column with `emptyLabel` MUST show that label, translated, as plain text in a cell without a value, and MUST leave a cell with a value to its renderer.

#### Scenario: Besluiten tot
- GIVEN the Afdelingshoofd mandate without a ceiling, and the column `{ key: "terms.plafond", format: currency, emptyLabel: "Unlimited" }`
- THEN its cell reads "Onbeperkt"
- AND the Behandelaar row reads "€ 5.000"

### Requirement: A cell shows the first field that has a value

A column with `firstOf` SHALL show, in each row, the value of the first listed field that holds a value other than an
object. When none does the cell SHALL read as empty. The object list SHALL pass `firstOf` and `secondaryLabels` on to the
table.

#### Scenario: An older quote line

- **GIVEN** the Product column with `firstOf: ["name", "product.name", "description"]`
- **WHEN** a line has no name, no extended product and the description "Ontwerp en bouw"
- **THEN** its Product cell reads "Ontwerp en bouw"

### Requirement: A head filter funnel stays inside its own cell

Outside the fit layout, a head label (sortable or plain) followed by a filter funnel SHALL leave the funnel's room in the
cell, so the funnel is never covered by the next head cell and keeps its 24px target (WCAG 2.2 2.5.8).

#### Scenario: A narrow filterable column

- **GIVEN** a table column declared 80px wide, sortable and filterable, with a label wider than the cell
- **THEN** the funnel lies inside the head cell and axe reports no `target-size` violation on it

### Requirement: A row icon can follow a field of the row

`rowIcon` SHALL also take an object `{ field, icons, tones?, icon? }`. Each row's leading icon SHALL be `icons[value]` for the row's value of `field`, else `icon`, else no glyph. Its tile tone SHALL be `tones[value]`, else `rowIconTone`. The board look SHALL draw a `warning` tile tone in the warning pill's colours. A string or function `rowIcon` SHALL behave as before.

#### Scenario: a warning notice leads with a warning tile
- GIVEN a list with `rowIcon` `{ field: "level", icons: { warning: "AlertOutline", info: "InformationOutline" }, tones: { warning: "warning" } }`
- WHEN a notice with level `warning` and one with level `info` are listed
- THEN the first row's tile shows the alert icon on the warning tone and the second the info icon on the primary tone

### Requirement: A secondary line names each value of a list field

A `secondary` template SHALL be read in the host's translation, as a column `template` is. A list value on a `secondary` line SHALL name each entry through the column's `secondaryLabels` for that field (an entry it does not name stays as stored), translated, and join them as a list in the page's language. Empty entries SHALL be left out.

#### Scenario: where a notice shows
- GIVEN a column with `secondary` "{level} · toont op {surfaces}" and labels for `site` (website) and `portal` (Mijn Zuiddrecht)
- WHEN a notice on `['site', 'portal']` is listed in Dutch
- THEN its line reads "Informatie · toont op website en Mijn Zuiddrecht"

### Requirement: A column can name its value by the row's fields

A column's `valueWhen` (`[{ when, value }]`, `when` a condition or a list of conditions in the `rowClass` grammar) SHALL give the cell the `value` of the first rule that holds on the row; the cell SHALL draw it as any value. With no rule holding the cell SHALL hold the stored value.

#### Scenario: a running notice reads as visible now
- GIVEN a status column with a rule `published` and `startsAt <= @now` and `endsAt >= @now` giving `visible`, and one `published` and `endsAt < @now` giving `expired`
- WHEN a running, an ended, an upcoming and a draft notice are listed
- THEN their cells hold `visible`, `expired`, `published` and `draft`

### Requirement: An avatar cell can show a referenced object

An `avatar` cell whose `widgetProps.resolve` names a register and schema SHALL read its value as the id of an object
in that schema, and SHALL show that object's `labelField` (falling back to `title`, then `@self.name`) as the name,
with the name's initials in the circle. While the name is not resolved it SHALL show the id with an empty circle. An
empty cell SHALL show a dash. An avatar cell without `resolve` SHALL render as before.

#### Scenario: Chair of a meeting

- **GIVEN** a column `{ key: "chair", widget: "avatar", widgetProps: { size: 28, resolve: { register: "decidiq", schema: "participant", labelField: "fullName" } } }`
- **AND** a row whose `chair` is the uuid of participant "Anna de Vries"
- **WHEN** the table renders
- **THEN** the cell shows a 28px circle with "AV" and the name "Anna de Vries", and not the uuid

### Requirement: A date cell can be a date tile with a time range

A `date` cell with `widgetProps.layout: "block"` SHALL draw a 46px tile holding the day number over the short month
(without a trailing dot), and beside it the weekday and the time of day. When `widgetProps.endField` names a row
field with a date, the time SHALL be the range from the start to that time ("09.30 tot 12.00 uur" in Dutch). A date
without a time of day SHALL draw no time line. A `date` cell without the layout SHALL render as before.

#### Scenario: Meeting date and time

- **GIVEN** a column `{ key: "scheduledDate", widget: "date", widgetProps: { layout: "block", endField: "endDate" } }`
- **AND** a row with `scheduledDate` 2026-10-06 09:30 and `endDate` 2026-10-06 12:00, read in Dutch
- **WHEN** the table renders
- **THEN** the cell shows a tile "6" over "okt", and beside it "dinsdag" over "09.30 tot 12.00 uur"

### Requirement: A secondary line shows an enum field by its label

When a column's `secondary` names a field (as a bare key or inside a `{field}` template) whose schema property is an
enum, the table SHALL show that field's label from `x-enum-labels` (or `enumLabels`) in the user's language, and the
translated stored value when it has no label. A field that is not an enum SHALL show its stored value as before.

#### Scenario: Meeting type under the body

- **GIVEN** a column `{ key: "bodyName", secondary: "meetingType" }` and `meetingType` an enum with label "Regular meeting" for `regular`
- **WHEN** a row with `meetingType: "regular"` renders
- **THEN** the second line reads "Regular meeting" (in Dutch "Gewone vergadering"), not "regular"

### Requirement: A table column's secondary line can count what points at the row itself

A `secondaryRefs` alias MAY declare `self: true`. Its `counts` SHALL then count, per row, the records whose `where` reads the row through `@self.<path>`, in one batched count request for the visible rows, without reading the row again. A single `secondary` template over references SHALL name its values through `secondaryLabels`, as a line without references does, and a label holding `{n}` SHALL read with the value in its place.

#### Scenario: open cases under a case type
- GIVEN case type "Omgevingsvergunning" shipped by the app (owner `__system__`) with 19 open cases, and one an organisation made with 1 open case
- WHEN the case type list renders `"{@self.owner} · {subject} · {own.openCases}"` with `own: { self: true, counts: { openCases: { register: 'dossiq', schema: 'case', where: { caseType: '@self.id', isFinalStatus: false } } } }` and labels `{ '@self.owner': { __system__: 'Shipped', '*': 'Own case type' }, 'own.openCases': { 1: 'One open case', '*': '{n} open cases' } }`
- THEN the first row reads "Meegeleverd · Omgevingsvergunning · 19 lopende zaken" in Dutch
- AND the second reads "Eigen zaaktype · Klacht · 1 lopende zaak"
- AND the counts go out as one request

#### Scenario: a count that cannot be read
- GIVEN the count request fails
- WHEN the list renders
- THEN the line reads without its count ("Meegeleverd · Omgevingsvergunning")

### Requirement: A table column's secondary line can read the records its row points at

A column MAY declare `secondaryRefs`, aliases for records the row references. The table SHALL read each referenced record once per id and fill the secondary line from the row with those records under their aliases. A reference MAY declare `counts`, count aggregates over the records pointing at the referenced record. `secondary` MAY list templates; the first whose fields all hold a value SHALL be drawn, and no line SHALL be drawn when none fills.

#### Scenario: newsletters to a segment and to a list
- GIVEN a newsletter sent to segment "Verenigingen in Zuiddrecht" (estimated 412) and one sent to mailing list "Afvalnieuws" with 2180 active subscriptions
- WHEN the newsletter list renders with templates "Segment: {segment.name|lowerfirst} · {segment.estimatedSize|number} contacten" and "Mailinglijst: {list.name} · {list.subscribers|number} abonnees"
- THEN the first row reads "Segment: verenigingen in Zuiddrecht · 412 contacten"
- AND the second row reads "Mailinglijst: Afvalnieuws · 2.180 abonnees" in Dutch
- AND the segment is read once for every row that points at it

#### Scenario: a reference that cannot be read
- GIVEN a referenced record the server refuses
- WHEN the list renders
- THEN that row draws no secondary line

### Requirement: A table column can carry a muted line above its value

A CnDataTable column SHALL take `overline`, read like `secondary` (a function of the row, a template with `{field}`
placeholders, or a field key), or `overlineText`, a fixed text in the host's translation, and SHALL draw it as a muted
line above the cell's value. An overline that resolves to nothing SHALL draw no element.

#### Scenario: PtToegangsverzoeken "Gevraagde toegang"

- **GIVEN** a column `{ key: "onBehalfOf", overlineText: "Cases of" }` in a Dutch app that translates it "Zaken van"
- **THEN** the cell reads "Zaken van" in muted text above the organisation's name

#### Scenario: an overline from the row

- **GIVEN** a column `{ key: "title", overline: "{number} · {type}" }`
- **THEN** the cell reads the filled template above the title, and nothing above it for a row where both are empty
<!-- synced from template-cell-is-text (archived 2026-12-05) -->

### Requirement: A template cell shows its filled line as text

A table column with a `template` SHALL show the filled line as text. The schema type or format of the column's key
SHALL NOT format that line again.

#### Scenario: PqContactmomenten

- **GIVEN** the column `{ key: "occurredAt", template: "{occurredAt|relativetime}" }` over a `date-time` property
- **AND** a contact moment at 09:42 today
- **THEN** the cell reads "vandaag, 09:42", not "—" and not a date in 2001

### Requirement: An empty avatar cell can name the row's group

An `avatar` cell with `widgetProps.groupField` that holds no person SHALL show the display name of the first group id
in that row field, with the group name's initials in the circle, written into `groupLabel` at `{group}` when that is
set. While the name is looked up it SHALL show the id. A cell holding a person, or a row without a group, SHALL render
as before.

#### Scenario: A pooled task

- **GIVEN** a column `{ key: "assignee", widget: "avatar", widgetProps: { user: true, groupField: "candidateGroups", groupLabel: "{group}, unclaimed" } }`
- **AND** a task without assignee whose `candidateGroups` is `["woo-team"]`, display name "Team Woo"
- **THEN** the cell shows "TW" and "Team Woo, niet geclaimd"

### Requirement: A board table row marked overdue has a red leading edge

In the board look, a table row carrying the class `cn-row--overdue` SHALL show a 4px edge in the error colour on its
leading side. Rows without the class SHALL be drawn as before.

#### Scenario: DqTaken

- **GIVEN** the Tasks list with `rowClass: [{ when: { field: "dueAt", op: "lte", value: "@today" }, class: "cn-row--overdue" }]`
- **THEN** a task due yesterday or today shows a red edge at the start of its row

### Requirement: A linked row keeps the checkbox switch's input out of the flow

A table row with a route SHALL lift its controls above the row link without moving a checkbox switch's hidden input
into the flow, so a selection column does not change the row's height.

#### Scenario: The case types list

- **GIVEN** the case types table with a selection column and rows that open the case type
- **THEN** a two-line row is 66px, as DqZaaktypen draws it

### Requirement: A board person chip row is 66px

In the board look, a table cell holding a grey person chip with a second line SHALL have 14px of padding above and below.
The name SHALL sit 2px above the second line, which SHALL be 14px on the normal line height.

#### Scenario: DqContacten

- **GIVEN** the contacts list
- **THEN** each row is 66px tall
