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
