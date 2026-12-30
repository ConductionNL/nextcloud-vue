# reports-page Specification

## Purpose

TBD - created by archiving change reports-page-widgets-section. Update Purpose after archive.

## Requirements

### Requirement: The widgets under the cards can carry their own header and filters

With `config.widgetsSection` set, CnReportsPage SHALL hand its `title`, `description`, `pageFilters`, `headerActions`, `dateRange`, `kpiRow` and `kpiColumns` to the dashboard grid it draws under the cards, and SHALL show the grid's header row when the section has a title. A section naming `requiresApp` SHALL hide the grid when that app is not installed. Without `widgetsSection` the grid SHALL stay headerless.

#### Scenario: the KCC report on dossiq's reports page
- **GIVEN** a reports page whose widgets section is titled "KCC volume and SLA" with a channel filter, a date range and an Excel export, and pipelinq is installed
- **WHEN** the page renders
- **THEN** the grid under the cards SHALL show that title, the filter, the range and the export, and its widgets SHALL read the filter as `@page.channel`

#### Scenario: the app the section reads from is missing
- **GIVEN** the same section with `requiresApp: pipelinq` and pipelinq not installed
- **WHEN** the page renders
- **THEN** no widgets grid SHALL be drawn

### Requirement: A chart reads an object of label value pairs

With `endpointSource.entries: true`, CnChartWidget SHALL read the payload (after `responsePath`) as an object of label: value pairs and SHALL draw one category per key, in the order sent, named through `entryLabels` when given, with the values as one series named `entriesName`. A payload that is not an object SHALL draw nothing.

#### Scenario: pipelinq's contact volume per channel
- **GIVEN** an endpoint answering `{ distribution: { telefoon: 1203, email: 487 } }` and `entryLabels` naming telefoon "Phone"
- **WHEN** a bar-list chart reads it with `responsePath: distribution` and `entries: true`
- **THEN** it SHALL draw the rows Phone 1,203 and email 487

### Requirement: A reports page carries header buttons

A reports page SHALL draw each `headerButtons` entry that has a `label` and an `action` as a button beside its title,
with its `icon` and translated label. A click SHALL run the `headerActions` entry whose id is the button's `action` (a
function or registry handler is called with `{ actionId }`, `navigate` pushes `route` with `params`, `type: "navigate"`
with a `target` opens that URL in a new tab) and SHALL emit `header-action` `{ action, id }`, except for
`handler: "none"`. Without the board look the buttons SHALL keep their declared order. Under the board look the secondary
buttons SHALL come first, then the buildiq square, then the primary buttons. A page without header buttons SHALL render
its header as before.

#### Scenario: The board's Downloaden button and square

- **GIVEN** a reports page under the board look with `headerButtons: [{ "label": "Downloaden", "action": "download", "icon": "Download" }]` and a `headerActions` entry `download`
- **WHEN** the page renders
- **THEN** "Downloaden" is drawn beside the title as a 40px button, followed by the buildiq square
- **AND** a click on it emits `header-action` with id `download`

#### Scenario: No header buttons

- **GIVEN** a reports page without `headerButtons`
- **WHEN** the page renders
- **THEN** the title stands alone, with no button row and no buildiq square

### Requirement: The reports page takes the board look

Under the board look the reports page SHALL draw its title at 28px bold over a 14px muted lead, SHALL draw one section
per declared category that holds a card, in the declared order and headed by the category's label at 18px bold, with
the cards that have no declared category first under no heading, and SHALL NOT draw the category filter. A card SHALL
draw its `icon` in a 44px tile beside its title (17px bold) and description (14px muted). Without the board look the
page SHALL render as before.

#### Scenario: decidiq Rapportages

- **GIVEN** cards in the categories "Besluiten en stemmingen" and "Vergaderingen en mensen"
- **WHEN** the page renders under the board look
- **THEN** it draws two sections with those headings, each a grid of icon cards, and no category select

### Requirement: A reports page draws widgets under its cards

A `type: "reports"` page with `widgets` SHALL draw them under its report cards as a dashboard grid placed by `layout`
(each widget a full row when there is no layout), without a second page header. A reports page without `widgets`
SHALL render as before.

#### Scenario: Meetings and efficiency

- **GIVEN** a reports page with two cards and a `sections` widget titled "Vergaderingen en efficiëntie" with `headerLink` "Hele rapportage", holding a stat with `note` "20 raad, 38 commissie" and a section "Gemiddelde duur per maand"
- **WHEN** the page renders
- **THEN** under the cards one card "Vergaderingen en efficiëntie" shows the link, the figures with their sub-lines, and the second section's heading
