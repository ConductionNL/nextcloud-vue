# object-list Specification

## Purpose

TBD - created by archiving change bleed-table-row-menu-fits. Update Purpose after archive.

## Requirements

### Requirement: A row menu fits in a bleed card table

In the board look a row menu in the last column of an edge-to-edge card table SHALL fit inside the card.

#### Scenario: objects on a case
- **THEN** each row's menu button is drawn whole, inside the card's right edge

### Requirement: A formatter column reads the schema's enum labels

A list column that names a `formatter` and states no enum SHALL carry the schema property's `enum` and enum labels to
its cells, so a formatter that prints an enum's label finds it.

#### Scenario: PqProject Taken in deze cyclus

- **GIVEN** a status column `{ widget: "badge", formatter: "enumLabel" }` on a schema whose status has `x-enum-labels`
- **THEN** the pills read "In behandeling" and "Klaar", not "inProgress" and "closed"

### Requirement: A list can put its Add in the title row

With `content.addPlacement: "header"` CnObjectListWidget SHALL report its Add in its `header` event as `actions: [{ label, icon, add: true, variant: "secondary", run }]`, the icon `content.addIcon` or Plus, and SHALL draw no Add below the rows or in its empty state. Without create rights it SHALL report no Add.

#### Scenario: Contact moments on a ticket

- **GIVEN** the ticket's contact moments list with `addPlacement: "header"`, `addIcon: "Phone"` and `addLabel: "Log contact"`
- **WHEN** it renders
- **THEN** it reports "Contact vastleggen" with the phone icon for the title row and draws no button under the table

### Requirement: A tab panel heading carries what its widget reports

A bare CnDetailWidgetHost SHALL emit `panel-header` with what its widget reported for the title row. A single-widget tab with `showTitle: true` SHALL draw the reported subtitle under the widget title and the reported actions as buttons beside it, and SHALL draw that heading even when the title repeats the tab label. A tab without `showTitle` SHALL draw none of it.

#### Scenario: The Contact moments tab

- **GIVEN** the tab "Contactmomenten" with `showTitle: true` over the list above, whose `headerSubtitle` reads "{total} on this ticket, newest first"
- **WHEN** the list has two rows
- **THEN** the panel heading reads "Contactmomenten", "2 bij dit ticket, nieuwste eerst" and the outlined "Contact vastleggen" button

### Requirement: A list can offer more than one Add

An object list SHALL read `content.addActions` (`[{ label, icon?, createDefaults? }]`) as extra adds. Each SHALL open the
list's own create form with its `createDefaults` merged over the list's `createDefaults`; the list's own Add SHALL keep
the list's defaults. The host SHALL draw the extra adds wherever it draws the list's Add, and none while a declared
`createAction` replaces the create form.

#### Scenario: A line of your own

- **GIVEN** quote lines with `createDefaults` `{ kind: "catalogue" }` and an extra add "Add own line" with `{ kind: "own" }`
- **WHEN** the extra add is chosen
- **THEN** the create form opens with `kind` "own" and the quote already chosen

### Requirement: A list can end in the totals of the record it sits on

An object list SHALL read `content.totals` (`[{ label, path, format?, emphasis? }]`) from the record of the page it sits
on and draw them in a box beside the footnote, a `currency` value as a money amount in the reader's language, and a
label translated and then filled from the record (`{path}`, "VAT {vatRate}%"). A row
without a value SHALL be left out; without the key the footnote SHALL stay as it was.

#### Scenario: Board PqOfferte

- **GIVEN** a quote with subtotal 4428, VAT 929.88 and total 5357.88
- **WHEN** its lines list declares the three totals, the last with `emphasis`
- **THEN** the box reads Subtotal € 4.428,00, VAT € 929,88 and, set apart, Total € 5.357,88

### Requirement: An object list can end with a row of links

With `content.footerLinks` CnObjectListWidget SHALL draw a row of links under the list, each label and note through
the host translate. A `route` link SHALL carry its token-resolved `query` and follow the router; an `href` link SHALL
be a plain link. A link with `group` SHALL show only to members of that group.

#### Scenario: DqZaakGerelateerd

- **GIVEN** links "All cases on this object" (route `Cases`, query `object: @objectId`) and "Manage object types"
  (note "(administrators only)", group `admin`)
- **WHEN** an administrator opens the case
- **THEN** both links show, the second with its note

#### Scenario: Not in the group

- **GIVEN** the same links
- **WHEN** a user outside `admin` opens the case
- **THEN** only "All cases on this object" shows

### Requirement: A row action can read its row

A CnObjectListWidget row action SHALL fill `@row.<field>` and `{field}` from the row in its `target`, `url`, `payload`,
`params`, `props`, `query` and `filename`, and SHALL leave `{objectId}` and the page's `@`-tokens to the page context. A
`navigate` row action whose target holds a row token SHALL render as a link per row. A row value filled into a `target` or `url` SHALL be
URL-encoded. A `navigate` row action with `route` and `query` SHALL render as a router location per row, its query's row
tokens filled from the row.

#### Scenario: DqZaakGerelateerd

- **GIVEN** an object list with the row action `{ "type": "navigate", "target": "/cases?object=@row.id" }`
- **THEN** each object row's "Alle zaken op dit object" links to the cases of that object

#### Scenario: Route and query with an object URL

- **GIVEN** the row action `{ "type": "navigate", "route": "Cases", "query": { "_related[caseObject][case][objectUrl]": "{objectUrl}" } }`
- **AND** a row whose `objectUrl` holds `?` and `&`
- **THEN** the row links to `Cases` with that object URL as one query value

### Requirement: A named column keeps the schema's format and enum labels

A CnObjectListWidget column on a top-level key that does not state its own `format`, `enum`, `widget` or `formatter`
SHALL take the schema property's `format` and its `enum` with `enumLabels` or `x-enum-labels`, also when the column
states its own `label`.

#### Scenario: Contact moments

- **GIVEN** columns `{ key: "channel", label: "Kanaal" }` and `{ key: "receivedAt", label: "Ontvangen" }`
- **AND** a schema where `channel` is an enum with `x-enum-labels` and `receivedAt` is `format: date-time`
- **THEN** the channel cell shows the label and the received cell shows a date

#### Scenario: The column says its own

- **GIVEN** a column with its own `format`, `enum` or `widget`
- **THEN** that column keeps it
