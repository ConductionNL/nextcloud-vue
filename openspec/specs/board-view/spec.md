# board-view Specification

## Purpose

A board card reads as the board draws it, whatever the theme does to links.

## Requirements

### Requirement: A board card reads as the board draws it

Under the board look a card's title SHALL be drawn in the main text colour without an underline, also under a theme that colours and underlines links with `!important`. The card's selection checkbox SHALL take no space and be transparent unless the card is hovered, holds focus, or the board holds a selection, and SHALL stay reachable with Tab. On a device without hover the checkbox SHALL always show.

#### Scenario: Werkbord under thematiq

- **GIVEN** a board look board under a theme with `a { color; text-decoration: underline } !important`
- **THEN** each card title is in the main text colour without an underline
- **AND** no checkbox shows on a card the pointer is not over

#### Scenario: Selecting with the keyboard

- **GIVEN** the same board
- **WHEN** the reader tabs to a card's checkbox and presses Space
- **THEN** that checkbox shows while it holds focus, and once the card is selected every card shows its checkbox

### Requirement: A column can carry a capacity

With `source.capacityField` on a `columnFields` entry, a column made from one referenced row SHALL take that row's
number above 0 as its limit. A column merged from two or more rows SHALL show no limit. A lifecycle state's
`capacity` SHALL be its column's limit. A column with a limit SHALL read "count / capacity" in its header, counted
over every lane, and SHALL be drawn full (error colour and the word "full" for a screen reader) when the count is at
or past the limit. A column without a limit SHALL read its count as before.

`config.board.fullNote` SHALL be drawn under a full column's heading, and `config.board.mergedNote` (with `{count}`, the merged rows) under a column merged from two or more rows.

#### Scenario: Hoorzitting holds one of one

- **GIVEN** the bezwaar status Hoorzitting has capacity 1 and one case
- **THEN** its header reads "1 / 1" in the full style, and Besluit with capacity 2 and no case reads "0 / 2"

#### Scenario: A merged column

- **GIVEN** "In behandeling" is merged from a Woo row (capacity 1) and a bezwaar row (capacity 5)
- **THEN** its header reads the count only, and once the board is narrowed to Woo it reads "1 / 1"

### Requirement: A drop into a full column is refused

A move into a full column SHALL be refused with "{column} is full: {count} of {capacity}." without asking the host,
for a drag, the card menu and the Move to select. During a drag a full column SHALL fade; in the card menu it SHALL
read "full" and be disabled. A move into a referenced row whose cards already reach its limit SHALL be refused with
the same sentence before the move handler or the PATCH runs, also in a merged column.

#### Scenario: A bezwaar case to a full Hoorzitting

- **WHEN** a bezwaar case is dropped on Hoorzitting, which holds one of one
- **THEN** the board says "Hoorzitting is full: 1 of 1." and nothing is written

#### Scenario: The full row of a merged column

- **WHEN** a Woo case is dropped on the merged "In behandeling" whose Woo row holds one of one
- **THEN** the board says "In behandeling is full: 1 of 1." and nothing is written, and a bezwaar case dropped there is written

### Requirement: A column colour can be mapped to a CSS colour

With `source.colorMap` on a `columnFields` entry, a column whose colour, after the merge, is a key of the map SHALL be
drawn in that key's CSS colour. `neutralColor` SHALL compare the stored colours, before the map applies. A colour the
map does not list, an empty mapping, and a board without `colorMap` SHALL draw as before.

#### Scenario: A merged column draws the mapped colour

- **GIVEN** "In behandeling" is merged from a grey row and an orange row, with `neutralColor: "grey"`
- **AND** `colorMap` maps "orange" to `var(--nl-color-orange, #e17000)`
- **THEN** the column dot is drawn in `var(--nl-color-orange, #e17000)`

#### Scenario: A light tint draws a dot

- **GIVEN** "Ontvangen" is coloured "grey-light" and `colorMap` maps it to `var(--nl-color-grey-light, #f0f0f0)`
- **THEN** the column dot is drawn in #f0f0f0 where the theme sets no token

### Requirement: A board can declare the states its columns come from

`config.board.states`, for the `statusField`, and `config.board.columnFields[].states`, for that column field, SHALL
be an array of values or `{ key, label?, color?, hidden?, closed? }` entries. When one is present for the active
column field, the board SHALL draw its columns from it, in its order, instead of from the field's enum or lifecycle
states. An entry with `hidden: true` SHALL draw no column; its cards SHALL land in the "Elsewhere" column. An entry
with `closed: true` SHALL start folded. A column field with a `source` or `kind: values` SHALL ignore `states`.
Without `states` the board SHALL read the field's enum or lifecycle states as before.

#### Scenario: Tickets by status

- **GIVEN** the ticket status enum `new, in_progress, awaiting_customer, resolved, completed, rejected, converted, closed`
- **AND** `board.states` `["new", "in_progress", "awaiting_customer", { "key": "completed", "label": "Finished" }, { "key": "converted", "closed": true }, { "key": "rejected", "closed": true }, { "key": "resolved", "hidden": true }, { "key": "closed", "hidden": true }]`
- **WHEN** the tickets list opens in board view
- **THEN** it draws New, In progress, Waiting for customer, Finished, then Converted and Rejected folded, and no Resolved or Closed column

#### Scenario: No declared states

- **GIVEN** a board without `states`
- **WHEN** it opens
- **THEN** its columns are the field's enum values, as before

### Requirement: The index board shows every matching row

A self-fetching index page in board view SHALL ask for 500 rows per fetch instead of the table's page size, and SHALL give the table its own page size back when the reader leaves the board. When more rows match than it holds, the board SHALL say how many it shows of how many match and SHALL offer "Load more", which adds the next batch after the rows already shown. A batch whose query changed while it loaded SHALL be dropped. A host-fed page SHALL keep receiving `page-changed`.

#### Scenario: Werkbord with 284 open cases

- **GIVEN** a self-fetching index page over 284 matching cases, opened in board view
- **WHEN** it loads
- **THEN** it asks for one batch of 500 rows and the board holds all 284
- **AND** the footer reads "Toont 284 van 284" without a "Meer laden" button

#### Scenario: More cases than one batch

- **GIVEN** 612 matching cases in board view
- **WHEN** the reader presses "Meer laden"
- **THEN** page 2 is fetched and its 112 cases are added after the 500 already shown
- **AND** the footer reads "Toont 612 van 612"

#### Scenario: Back to the table

- **GIVEN** a page with a table page size of 25 in board view
- **WHEN** the reader switches to the table
- **THEN** the table fetches page 1 at 25 rows

### Requirement: A move target can be blocked with a reason

A `moveTargetsHandler` answer and the `allowedMoves` prop SHALL accept entries `{ key, allowed, reason }` besides
plain ids, mixed in one answer. An entry with `allowed: false` SHALL block its column. In the card menu a blocked
column SHALL be disabled and show its reason under its name; without a reason it SHALL read "not allowed". While the
card is dragged, a blocked column with a reason SHALL show the reason under its header at full contrast. A drop on a
blocked column SHALL be refused with the reason, or with "{name} cannot move to {column}." without one, and SHALL
write nothing. A plain id SHALL allow its column as before.

#### Scenario: A Woo case without a decision

- **GIVEN** the handler answers `["s1", "s2", { "key": "s3", "allowed": false, "reason": "Er is nog geen besluit vastgelegd." }]` for a Woo case
- **WHEN** the person opens the case's menu
- **THEN** "Besluit" is disabled with "Er is nog geen besluit vastgelegd." under it, and "In behandeling" is open

#### Scenario: Dragging that case

- **WHEN** the person drags the case
- **THEN** Besluit shows "Er is nog geen besluit vastgelegd." under its header, and a drop there is refused with that sentence

### Requirement: A merged column prefers a chosen colour

With `source.neutralColor` on a `columnFields` entry, a column merged from two or more referenced rows SHALL take the
first row colour, in column order, that is neither empty nor the neutral colour. When no row has such a colour, the
column SHALL take the neutral colour if a row holds it. Colours SHALL be compared as written, so "Grey" and a hex value
are chosen colours when the neutral colour is "grey". Without `neutralColor` a merged column SHALL take its first row's
colour.

#### Scenario: A grey row before an orange one

- **GIVEN** "In behandeling" is merged from a Woo row coloured grey, listed first, and a bezwaar row coloured orange
- **AND** the column field declares `neutralColor: "grey"`
- **THEN** the "In behandeling" column is drawn orange

#### Scenario: Every row grey

- **GIVEN** "Ontvangen" is merged from two rows coloured grey and the column field declares `neutralColor: "grey"`
- **THEN** the "Ontvangen" column is drawn grey

#### Scenario: No neutral colour declared

- **GIVEN** the same rows and no `neutralColor`
- **THEN** "In behandeling" is drawn grey, the colour of its first row

### Requirement: Columns can be the rows a field references

A `columnFields` entry with a `source` SHALL take its columns from the rows of the referenced schema, fetched with one
list request per field, not from the values on the cards. The columns SHALL be ordered by `orderField`. Rows with
the same `mergeBy` value SHALL make one column. With `narrowBy` and one page filter value on `narrowBy.rowField`, the
columns SHALL be the rows of that parent only. A card SHALL sit in the column of the row it references.

#### Scenario: Statuses of two case types

- **GIVEN** statusType rows of two case types, both with "Ontvangen" and "In behandeling"
- **WHEN** the board shows the cases by status, merged by name
- **THEN** there is one "Ontvangen" column holding the cases of both types, and an empty stage is still a column

### Requirement: A board can switch the field its columns come from

With two or more `columnFields` the board view SHALL draw a "Columns:" select after the search. Picking a field
SHALL rebuild the columns from it. `narrow` SHALL draw a select that sets the page filter on its field. `hint` SHALL
draw one sentence after the controls.

#### Scenario: Status, type, assignee

- **WHEN** the person picks "type" in "Kolommen:"
- **THEN** the columns are the case types

### Requirement: A field without a referenced schema takes its values

A `columnFields` entry with `kind: "values"` SHALL take its columns from the values present on the rows, then one
column for no value, labelled `emptyLabel`.

#### Scenario: Assignee

- **WHEN** the person picks "behandelaar"
- **THEN** there is a column per assignee and a "Niemand" column

### Requirement: A drop writes the reference

A drop or a menu move on a reference column SHALL write the referenced row of the card's own parent. A column with no
row for that parent SHALL refuse the move. A named `moveHandler` SHALL make the move when given; else the field SHALL
be written with a PATCH. `readOnly` SHALL give no move.

#### Scenario: A bezwaar case to "In behandeling"

- **WHEN** a bezwaar case is dropped on the merged "In behandeling" column
- **THEN** its status is written as the bezwaar row of "In behandeling"

### Requirement: The board shows where a card can go

With `moveTargetsHandler` the board SHALL ask where a card may go when its menu opens or its drag starts. Columns out
of reach SHALL fade during the drag, read "not allowed" in the card menu, and refuse a drop without a write.

#### Scenario: A Woo case cannot skip to Besluit

- **WHEN** the person opens the menu of a Woo case in "Ontvangen"
- **THEN** "Besluit" reads "not allowed", and a drop on it is refused

### Requirement: Cards can be selected for bulk actions

With `selectable` every card SHALL carry a checkbox that feeds the page's selection, so the bulk band works on the
board.

#### Scenario: Select a card

- **WHEN** the person checks a card
- **THEN** the page's selection holds it

### Requirement: A wide board can wrap its columns

With `wrap` the columns SHALL wrap onto more rows, as many to a row as fit at 240px, instead of scrolling sideways.

#### Scenario: Many statuses

- **WHEN** a board has more columns than fit
- **THEN** they continue on the next row and nothing scrolls sideways

### Requirement: A card field can show through a formatter

`card.formatters` SHALL map a card role's field to a formatter id in the app's `cnFormatters` registry. The card SHALL
show that field's value through the formatter, as a table cell with that `formatter` does.

#### Scenario: The case type pill

- **GIVEN** `card.pill` is `caseType` and `card.formatters.caseType` is `caseTypeName`
- **THEN** the pill reads "Woo-verzoek", not the case type's id

### Requirement: The address can open a list in a view mode

An index page SHALL open in the view mode `?_view=<mode>` names when the page offers that mode, and SHALL switch when
the address changes to another offered mode. When the address drops `_view` while the page still shows the mode the address opened, the page SHALL return to its own view mode. A mode the page does not offer SHALL be ignored. The key SHALL never be read as a list filter. A menu entry's `query`
can so open the one list of a schema as its board, without a second index page.

#### Scenario: The Werkbord entry

- **GIVEN** a menu entry to the Cases page with `query: { "_view": "board" }`
- **WHEN** the person opens it
- **THEN** Cases opens in its board view

#### Scenario: A plain link leaves the board the address opened

- **GIVEN** Cases opened in its board view from `?_view=board`
- **WHEN** the person follows a plain link to Cases (the address drops `_view`)
- **THEN** Cases shows its own view mode again, at the table's page size
- **AND** a view mode the person picked after opening stays

### Requirement: The board column grid

In the board look CnBoardView SHALL lay its columns out as a CSS grid with
one track per column of `minmax(240px, 1fr)` and a 16px gap, inside a
container that scrolls horizontally when the tracks do not fit. A column
SHALL have `--color-background-dark` ground, radius 12px, 12px padding and a
12px gap between its header and cards, aligned to the top. Without the
board look the columns SHALL keep the fixed 260px width.

#### Scenario: Four columns share a wide screen

- **GIVEN** a board look board with four columns in a 1184px wide content area
- **WHEN** it renders
- **THEN** each column is 284px wide and there is no horizontal scroll

#### Scenario: Six columns scroll

- **GIVEN** six columns in the same area
- **WHEN** it renders
- **THEN** each column is 240px wide and the board scrolls sideways

### Requirement: The board column header

In the board look a column header SHALL be an `h2`-level heading of
15px/700 holding a 10px round dot, the column label and, pushed to the end,
a count badge (`--color-main-background`, radius 10px, padding 1px 8px,
12px text) that shows the column's total. The dot's colour SHALL come from
`config.board.colorField` on the column's state, else the lifecycle state's
declared colour, else the secondary text colour. With
`config.board.sumField` set a 13px grey line under the heading SHALL show the
column's sum of that field, formatted as the field's format declares.

#### Scenario: Count as a badge

- **GIVEN** a board look column "In progress" with 19 cards
- **WHEN** it renders
- **THEN** the heading shows a dot, "In progress" and a badge reading 19 at its right end

#### Scenario: A sum under the title

- **GIVEN** `sumField: "amount"` with three cards of EUR 100
- **WHEN** the column renders
- **THEN** a line under the heading reads "EUR 300,00"

### Requirement: The board card anatomy

In the board look a card SHALL be white, radius 10px, padding 14px, a 1px
`--color-border` border and an 8px gap, and SHALL render from
`config.board.card`: the title (15px/700, line height 1.3) as the link that
opens the card, the sub line (13px, `--color-text-maxcontrast`, its fields
joined by a middle dot), the pill (a status pill in the field's colour),
and a footer above a 1px hairline with 8px top padding holding the due date
left (13px; 600 in the warning text colour when soon, 700 in the error text
colour when late) and the owner as a 26px avatar right. A late card SHALL
add a 3px inset edge in `--color-error`. When `card` is missing the first of
`cardFields` SHALL be the title and the rest the sub line. A role whose
value is empty SHALL render nothing, and its separator SHALL go with it.

#### Scenario: The DqWerkbord card

- **GIVEN** `card: { title: "title", sub: ["identifier", "requester"], pill: "type", due: "deadline", owner: "assignee" }` and a case due today
- **WHEN** the card renders
- **THEN** it shows the title link, "2026-0061 · M. de Graaf", the type pill, "Due today" in the error colour with a red edge, and the owner's initials

### Requirement: The card shows no form controls at rest

In the board look a card SHALL NOT render the "Open" text button or the
"Move to" select. It SHALL render a 34px menu button at its top right whose
menu holds "Move to" with one item per other column, and the same menu
SHALL open on the M key while the card or a control inside it has focus.
Choosing a column SHALL run the identical transition call the drag runs.
The card SHALL stay a `listitem` container and SHALL NOT take
`role="button"`. Without the board look the select and the Open button
SHALL render as before.

#### Scenario: Moving with the keyboard

- **GIVEN** a board look card focused in column "Received"
- **WHEN** the user presses M and picks "Decision"
- **THEN** the host's transition runs once with the card and the target "Decision", as a drop would

#### Scenario: No nested controls

- **GIVEN** a board look board
- **WHEN** axe runs on it
- **THEN** it reports no nested-interactive or aria-required-children violation

### Requirement: A long column is cut with a show-more button

CnBoardView SHALL read `config.board.columnLimit` (default none). When a
column holds more cards than the limit it SHALL draw the first `limit`
cards and a full-width 34px button with a 1px dashed `--color-border-dark`
border and 13px/600 text reading "Show N more", N being the hidden count.
Pressing it SHALL reveal the rest of that column only. With `paged` true it
SHALL load the column's next page instead. The count badge SHALL keep
showing the column's total.

#### Scenario: Four of nineteen

- **GIVEN** `columnLimit: 4` and a column of 19 cards
- **WHEN** it renders
- **THEN** four cards and a dashed "Show 15 more" button render, and the badge reads 19

### Requirement: A drop can call an endpoint

A board view or a column field that declares `onDrop` with `type: "api-call"` SHALL send that call when a card is dropped on another column or moved there from its Move menu, and SHALL NOT write the object field. `@row.<field>` SHALL resolve to a field of the card, `@column` to the value the target column stands for (the referenced id on a reference column, else the column key) and `@columnKey` to the column key, in the `url` and at any depth of the `payload`. A refused call SHALL put the card back and show the server's message. A call whose address or payload names a token that resolves to nothing SHALL NOT be sent, and the card SHALL go back. A named `moveHandler` SHALL take precedence over `onDrop`, and a board-level `onDrop` SHALL apply only while the columns come from `statusField`.

#### Scenario: a drop sends the declared call
- **GIVEN** a board view with `"onDrop": { "type": "api-call", "url": "/apps/pipelinq/api/leads/@row.id/move", "payload": { "to": "@column" } }`
- **WHEN** the user drops lead 12 in the Won column
- **THEN** a POST SHALL go to `/apps/pipelinq/api/leads/12/move` with `{ "to": "<the Won column's value>" }`
- **AND** no PATCH of the lead SHALL be sent

#### Scenario: a refused call puts the card back
- **GIVEN** the same board
- **WHEN** the server answers the call with an error whose message is "A won lead needs a value."
- **THEN** the card SHALL return to its column
- **AND** the board SHALL show "A won lead needs a value."

#### Scenario: a named handler still wins
- **GIVEN** a board with both `moveHandler` and `onDrop`
- **WHEN** the user drops a card
- **THEN** the handler SHALL make the move and the call SHALL NOT be sent

### Requirement: A drop can ask a form first

A board view whose `onDrop` declares a `dialog` (`title`, `confirmLabel`, and the form's JSON Schema in `schema`) SHALL open that form when a card is dropped, and SHALL send the call with the form's values added to the body only after the form is confirmed. Cancelling the form SHALL put the card back without a call, and so SHALL a second drop while the form is open: the first drop is cancelled and only the second drop's form opens.

#### Scenario: a second drop cancels the open form
- **GIVEN** a drop form is open for one card
- **WHEN** the user drops another card
- **THEN** the first card SHALL go back without a call
- **AND** the second drop's form SHALL open

#### Scenario: the form opens before the call
- **GIVEN** a drop with `"dialog": { "title": "Why was it lost?", "schema": { "type": "object", "properties": { "reason": { "type": "string" } } } }`
- **WHEN** the user drops a card in the Lost column and fills in the reason
- **THEN** the call SHALL carry the reason in its body

### Requirement: A board's columns can follow a parent record

A board whose reference columns declare `narrowBy` (`{ field: "_parent", rowField }`), with a `narrow` select on the same field, SHALL draw only the records of the picked parent as its columns, and SHALL redraw them when another parent is picked.

#### Scenario: another pipeline is picked
- **GIVEN** a board whose reference columns are the stages of a pipeline, narrowed by `narrowBy` and a `narrow` select
- **WHEN** the user picks another pipeline
- **THEN** the columns SHALL be that pipeline's stages

### Requirement: Swimlanes follow a declared sort

A board with `swimlaneField` SHALL draw its cards in lanes by that field, with cards that have no value for it in one named lane, last. Within every column and lane the cards SHALL follow the board's declared `sort` (a `{ field, order }` key or a list of them), and the list's own order without one.

#### Scenario: cards in lanes
- **GIVEN** a board with `swimlaneField` owner and a `sort` by due date
- **WHEN** it renders
- **THEN** every card SHALL sit in its owner's lane, earliest due date first

### Requirement: A card can move without dragging

Every board card that can move SHALL offer a Move menu listing every other column of its lane, and picking one SHALL run the same move a drop runs, `onDrop` included.

#### Scenario: a keyboard user moves a card
- **GIVEN** a keyboard user on a board with `onDrop`
- **WHEN** they open a card's Move menu and pick Won
- **THEN** the declared call SHALL be sent, as for a drop
