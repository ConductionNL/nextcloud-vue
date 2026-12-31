# stat-grid-widget Specification

## Purpose

TBD - created by archiving change stat-grid-tiles-box. Update Purpose after archive.

## Requirements

### Requirement: A stat grid can box its figures

A `stat-grid` with `tiles: "box"` SHALL draw each cell on a tile of its own on the hover ground, padded 10px 12px with
an 8px radius and 10px between tiles, its label and caption at 13px and its value at 17px, at the normal line height, the caption unclamped.
Without `tiles` the cells SHALL stay flat in the card.

#### Scenario: Facturatie

- **GIVEN** DqTenant's Facturatie grid with `columns: 4` and `tiles: "box"`
- **THEN** Oktober, Dit jaar, Verwacht dit jaar and Quota each sit on a grey tile, as the board draws them

### Requirement: A stat grid can put its figures on cards

A `stat-grid` with `tiles: "card"` SHALL draw each cell on a card of its own on the main background, with the card
border, a 12px radius, padded 20px 22px, 16px between cards. With `tiles: "box"` or without `tiles` the cells SHALL be
drawn as before.

#### Scenario: Klachten: terugkerende patronen

- **GIVEN** DqProcessAnalysis's complaint figures as a borderless widget with `columns: 4` and `tiles: "card"`
- **THEN** Klachten per maand, Binnen de Awb-termijn afgehandeld, Gegrond verklaard and Gemiddelde afhandeltijd each sit on a card of their own, as the board draws them

### Requirement: A stat grid draws figures from a shared or their own source

The `stat-grid` widget SHALL draw one flat, stacked stat per cell in `columns` columns (default 2, at most 4). A cell
SHALL read the grid's `endpointSource` unless it names its own.

#### Scenario: Uw dag

- **GIVEN** a grid over dossiq's end-of-day endpoint with a cell Uren over humaniq's summary
- **THEN** Geopend and Vastgelegd read dossiq and Uren reads humaniq, in one card

### Requirement: A cell can show only while a condition holds

A cell with `visibleWhen` SHALL show only once its condition evaluates true. A condition that is false, fails or cannot
be read SHALL hide that cell and SHALL leave the other cells.

#### Scenario: humaniq absent

- **GIVEN** the Uren cell with `visibleWhen: { appInstalled: "humaniq" }` on an instance without humaniq
- **THEN** the grid shows the other figures and no Uren

### Requirement: A cell condition on the grid's url reads the grid's answer

A gated cell whose `visibleWhen.endpoint` is the url of the grid's own `endpointSource` (a GET without params) SHALL
read the answer of that endpoint-source read, through the shared endpoint-source cache, and SHALL NOT send a GET of
its own. A condition on any other url, or a grid read with params, SHALL read as before.

#### Scenario: Cell conditions reuse the grid's read

- **GIVEN** a stat-grid widget with `visibleWhen.endpoint` X, `content.endpointSource.url` X and gated cells whose `visibleWhen.endpoint` is also X
- **WHEN** the page loads
- **THEN** X is fetched once, and every cell whose condition holds is drawn

#### Scenario: A later evaluation reads the cached answer

- **GIVEN** that widget after its first load
- **WHEN** its cell conditions are evaluated again, because its cells change
- **THEN** the conditions read the grid's cached answer, at most the endpoint-source cache TTL old, and read X again once that TTL has passed
