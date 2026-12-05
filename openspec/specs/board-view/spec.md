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
