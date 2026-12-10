# index-list-board-look Specification

## Purpose

TBD - created by archiving change footer-note-in-the-default-look. Update Purpose after archive.

## Requirements

### Requirement: The default look shows its footer note

An index page in the default look SHALL show its footer note in the footer: after the page info while the list is
paged, and alone while a non-empty list needs no pager (one page, no more rows than `minItemsToShow`). Without a
note, the default look's footer SHALL be drawn as before.

#### Scenario: A one-page list in the default look

- **GIVEN** an index page in the default look with `footerNote` "A feed is declared by its app in lib/Settings/feeds.json." and four rows
- **WHEN** the page opens
- **THEN** the footer shows that note
- **AND** no page info and no page-size select are drawn

#### Scenario: A paged list in the default look

- **GIVEN** an index page in the default look with a footer note and three pages
- **WHEN** the page opens
- **THEN** the footer shows the page info, the note, the page links and the page-size select

### Requirement: A board list on one page can end in its note alone

An index page in the board look with `pagerOnOnePage: false` SHALL, while its list fits on one page and it has a
footer note, show that note alone in the footer, without the count and without the page links. With more than one
page, without a note, or without the key, the footer SHALL be drawn as before.

#### Scenario: Board PqWachtrij

- **GIVEN** the queue with `pagerOnOnePage: false` and nine waiting tickets
- **WHEN** the agent opens Wachtrij
- **THEN** the card ends in "Oudste eerst. Een ticket verlaat de wachtrij zodra iemand het in behandeling neemt."
- **AND** no "9 van 9" and no "1 Volgende" are drawn

### Requirement: An index list takes every title look the table draws

An index page's `rowTitle` (manifest `config.rowTitle`) SHALL accept `link`, `plain`, `text` and `strong`, and SHALL
pass the value to its table, which draws the title column in that look in the board look.

#### Scenario: PtInzendingen names its submissions

- GIVEN an index page with `rowTitle: "strong"` in the board look
- WHEN the list renders
- THEN the title column reads at 14px, weight 600, in the main ink, without an underline, 76px in from the table edge

#### Scenario: PtAanvraagformulieren starts with an ordinary cell

- GIVEN an index page with `rowTitle: "text"` in the board look
- WHEN the list renders
- THEN the title column reads as an ordinary 14px cell at weight 400 in the main ink

### Requirement: The Download button carries its icon

Under the board look an `export` header button SHALL carry the Download icon
unless the manifest names one, whether or not the manifest gives it a label.
Without a label it SHALL read "Download". Under the Nextcloud look the
declared icon SHALL be used as before.

#### Scenario: PqContacten with a labelled export button

- **GIVEN** `headerButtons: [{ "action": "export", "label": "Download" }]`
- **WHEN** the header renders under the board look
- **THEN** the button reads "Download" with the download icon

### Requirement: The view switch draws four segments by default

Under the board look, when the page sets no `viewSwitch`, the view switch
SHALL draw the four board segments (table, cards, board, map) as if
`viewSwitch: ["table", "cards", "board", "map"]` were set: a mode the page
cannot open is drawn disabled. A `viewSwitch` the manifest names SHALL win.
Without the board look the switch SHALL draw the offered modes only.

#### Scenario: PqContacten without board or map config

- **GIVEN** a contacts page with no `viewSwitch`, no board config and no `mapConfig`
- **WHEN** the switch renders under the board look
- **THEN** four segments render, board and map disabled

### Requirement: Unread rows are marked only where the reader asked for them

CnDataTable SHALL take `showUnread` (default true); off, a row with
`@self.unread` SHALL render like any other row, without bold and without the
unread dot. Under the board look an index page SHALL pass it on only when its
`personalLenses` include `unread`; under the Nextcloud look it SHALL always
pass it on.

#### Scenario: PqContacten for a new reader

- **GIVEN** contacts the reader never opened (`@self.unread: true`) on a board-look page without the Unread lens
- **WHEN** the table renders
- **THEN** no row is bold and no unread dot is drawn

### Requirement: A single page still draws its pager

Under the board look the table footer SHALL draw the page links on a single
page too: the current "1" and an inert "Next" (`aria-disabled`, no page
change), as the boards draw it. With more pages the footer SHALL read as
before. The inert "Next" SHALL be drawn in the main text colour, like the other
page links, and SHALL stay inert (`aria-disabled`, no page change, default cursor).

#### Scenario: Eighteen contacts

- **GIVEN** a board-look list with 18 records on one page
- **WHEN** the footer renders
- **THEN** it reads "18 of 18" at the start and "1", "Next" (inert) at the end

#### Scenario: The inert Next reads in the main ink

- **GIVEN** a board-look list with 18 records on one page
- **THEN** "Volgende" reads in the main text colour and does nothing when clicked

### Requirement: No sidebar toggle on the primary button

Under the board look Nextcloud's own sidebar toggle (`.app-sidebar__toggle`)
SHALL NOT be drawn on a page that holds an index page: it sits over the
content's top-right corner, which is the primary header button. The Filter
button opens the sidebar.

#### Scenario: PqContacten with a sidebar

- **GIVEN** a board-look contacts page with a closed sidebar
- **WHEN** the header renders
- **THEN** no dark square sits on "New contact"

### Requirement: The header funnel has the board's size

Under the board look a column header's filter button SHALL be 22px square and
sit 4px after the sort chevron, with its 14px muted icon.

#### Scenario: PqContacten with header filters on

- **GIVEN** a board-look table with header filters
- **WHEN** a header renders
- **THEN** the funnel is a 22px button 4px after the chevron

### Requirement: The address opens a view mode that arrives later

An index page SHALL open the mode `?_view=` names, the map included, when the
page offers it. When the page offers that mode only later (the map, once rows
with a geometry are in), it SHALL open then, unless the reader picked a view
first.

#### Scenario: DqZakenKaart

- **GIVEN** `/cases?_view=map` on a page whose map segment appears after the rows load
- **WHEN** the map segment appears
- **THEN** the page shows the map

### Requirement: A column can carry the row link

CnDataTable SHALL take `link: true` on a column: that column, not the first,
names the row. It carries the row link, the title look and the unread, lock
and indicator marks. Without the flag the first column does, as before.

#### Scenario: DqTeamwachtrij

- **GIVEN** columns waiting time, then case title with `link: true`
- **WHEN** the table renders
- **THEN** the case title is the row's link and title, the waiting time an ordinary cell

### Requirement: A named source counts its quick filters

A named source (`entitySource`) MAY offer `count(config)`. A quick-filter tab
with `showCount` on such a page SHALL show the number it answers for the tab's
filter over `sourceConfig`. The `tasks` source SHALL count through the inbox
endpoint's total. A source without `count` shows no numbers.

#### Scenario: DqTaken

- **GIVEN** `entitySource: "tasks"` and tabs with `showCount: true`
- **WHEN** the page renders
- **THEN** each tab shows its inbox total

#### Scenario: A tab that asks what the list asked takes the list's total

- **GIVEN** `entitySource: "endpoint"` and a counted tab whose filter adds nothing to the request the rows on screen came from
- **WHEN** the tab is counted
- **THEN** it SHALL show the total of that answer, and the endpoint SHALL NOT be read a second time
- **AND** a tab whose request differs in any parameter SHALL still be counted by its own read

### Requirement: The table header row is near-white

Under the board look the table's header row SHALL draw on a near-white ground
(the boards' #fafbfc), themeable through `--cn-board-table-head-bg`, not on
the hover grey.

#### Scenario: Any list board

- **GIVEN** a board-look table
- **WHEN** it renders
- **THEN** its header row is near-white

### Requirement: The index header reads title, count and the board buttons

Under the board look `CnIndexPage` SHALL render its header as two rows with
6px between them: row 1 an h1 of 28px, weight 700, line height 1.2, and the
header buttons at its end; row 2 the count line at 15px in
`--color-text-maxcontrast`, built from `config.countText` (a template with
`{shown}`, `{total}` and free text, default `"{shown} of {total}"`). The
header SHALL render no icon. `config.headerButtons` SHALL accept the button
kind `actions-menu`, which renders the page's header actions as one labelled
secondary menu button ("Actions") and renders nothing when the page has no
header actions. The header buttons SHALL render in this order whatever order
the manifest declares: `export` (labelled "Download", with its icon),
`actions-menu`, any other secondary button, the buildiq square, then the
primary button.

#### Scenario: The DqZaken header

- **GIVEN** `headerButtons: [{ action: "add", variant: "primary", label: "New case" }, { action: "export" }, { action: "actions-menu" }]`, two header actions and `countText: "{shown} of {total} open cases in your teams"`
- **WHEN** the page renders under the board look
- **THEN** row 1 reads "All cases", Download, Actions, the buildiq square, New case, and row 2 reads "8 of 48 open cases in your teams"

#### Scenario: No header actions

- **GIVEN** `actions-menu` declared and no header actions
- **WHEN** the page renders
- **THEN** no Actions button renders

@e2e include Assert the header button order and the count line against dossiq/DqZaken.

### Requirement: The toolbar sits on the ground in two rows

Under the board look `CnActionsBar` SHALL draw no background, padding or
radius and SHALL lay out two rows, 20px below the header and 20px above what
follows. Row 1, 8px gaps: the saved-view chips, a flexible spacer, the
"Save view" button (34px, radius 17px, 13px weight 600, background
`--color-primary-element-light`, text `--color-primary-element-light-text`)
when saved views are on, the Filter button, then the view switch. The Filter
button SHALL be a labelled secondary button 36px high, radius 8px, that opens
the facet sidebar (it replaces the icon-only "Search and columns" toggle) and
carries the number of active filters as a 20px badge filled
`--color-primary-element` with white 12px text, absent at zero. Row 2, 8px
gaps, 14px: the search field (40px high, radius 8px, not a pill, 1px
`--color-border-dark`, padding 0 12px 0 38px, `flex: 1 1 260px`, at most
360px), then, when filters are active, the muted label "Active:", one chip per
active filter (30px, radius 15px, padding 0 6px 0 12px, weight 600, on
`--color-primary-element-light` with `--color-primary-element-light-text`,
and a 22px round remove button named "Remove filter: <label>"), then a
"Clear all" link. Row 2 SHALL always render, so the search field is drawn on
a list with no active filter.

#### Scenario: Two active filters

- **GIVEN** a list under the board look with filters team and status active
- **WHEN** it renders in a browser
- **THEN** the Filter button shows 2, row 2 shows the search field, "Active:", two chips with remove buttons and "Clear all", and the toolbar has no background

#### Scenario: No active filter

- **GIVEN** the same list with no filter
- **WHEN** it renders
- **THEN** row 2 still shows the search field, the Filter button shows no badge, and there is no "Active:" label

@e2e include Measure both toolbar rows and the Filter badge against dossiq/DqZaken.

### Requirement: Saved views are chips with a count

Under the board look the saved views (and the quick filter tabs of
`CnQuickFilterBar`) SHALL render as a row of chips on the ground, not as a
menu: each chip a button 38px high, padding 0 14px, radius 19px, 14px weight
600, gap 8px before its count badge, with `aria-pressed`. An idle chip SHALL be
`--color-main-background` with a 1px `--color-border-dark` border; the
selected chip SHALL be filled `--color-main-text` with
`--color-main-background` text and no border. The count badge SHALL be padding
1px 7px, radius 10px, 12px: on an idle chip `--color-border` with
`--cn-board-text-soft`, on the selected chip `--cn-board-text-soft` with
white. A view without a count SHALL show no badge. Managing views (rename,
share, delete) SHALL stay in the existing saved-views menu, reached from the
"Save view" button's menu.

#### Scenario: Six views, one selected

- **GIVEN** six saved views with counts 48, 14, 3, 4, 19 and 15 and "All" selected
- **WHEN** the toolbar renders under the board look
- **THEN** six 38px chips render, "All" filled dark with a 48 badge, the other five outlined with grey badges

@e2e include Assert chip height, the pressed state and the badge colours against dossiq/DqZaken.

### Requirement: The view switch is four icon segments in a fixed order

Under the board look the view switch SHALL render as a group (named "View mode", "Weergave" as the boards write it)
on a track with padding 3px, radius 8px, gap 2px, background
`--color-background-dark`. Each segment SHALL be an icon-only button 40px by
34px, radius 6px, with its label as its accessible name and `aria-pressed`;
the active segment SHALL be `--color-main-background` with a 0 1px 2px
shadow, the others transparent in `--cn-board-text-soft`. There SHALL be no
sliding thumb. The segments SHALL appear in the order table, cards, board,
map, each one only when the page offers that mode.

#### Scenario: All four modes

- **GIVEN** a page that offers table, cards, board and map, with table active
- **WHEN** the switch renders under the board look
- **THEN** four 40px by 34px icon buttons render in that order and only the table segment is pressed

#### Scenario: A page without a map

- **GIVEN** a page that offers table, cards and board
- **WHEN** the switch renders
- **THEN** three segments render in the order table, cards, board

### Requirement: The bulk band is its own row

Under the board look the selection strip SHALL render outside the toolbar, as
its own row between the toolbar and the table card, and only while rows are
selected. It SHALL be a region named "Actions for the selection", padding 10px
14px, radius 10px, 8px gaps, 14px, background `--color-primary-element-light`,
text `--color-primary-element-light-text`. It SHALL start with a bold lead
("With the selected <plural>", the plural from the schema's title, default
"items"), then the bulk actions as secondary buttons 34px high, padding 0
12px, radius 8px, then an optional 13px hint (`config.bulkHint`). The
selection count SHALL stay announced through the existing live region.

#### Scenario: Three rows selected

- **GIVEN** three selected cases and five bulk actions under the board look
- **WHEN** the page renders in a browser
- **THEN** the band sits between the toolbar and the table, reads "With the selected cases", and shows five 34px buttons

@e2e include Select rows and assert the band's position between toolbar and card against pipelinq/PqTicketsSelectie.

### Requirement: The table is a white card with one row menu

Under the board look the table container SHALL be `--color-main-background`
with a 1px `--color-border` border, radius 12px, no shadow and no bottom
margin, clipping its content. Header cells SHALL be padding 12px 16px, weight
600, `--color-text-maxcontrast`, on `--color-background-hover`. Body cells
SHALL be padding 14px 16px at 14px, each row separated by a 1px
`--cn-board-hairline` top rule and no bottom rule. The selection column SHALL
be 28px wide with 18px checkboxes in `--color-primary-element`. The title
column SHALL render the title as a 15px weight 600 link in
`--color-main-text` with the column's `secondary` line under it in
`--color-text-maxcontrast`. A status column SHALL render a pill: padding 3px
10px, radius 12px, 13px weight 600, colours from the status colour map. The
last column, headed by a visually hidden "Actions", SHALL hold one 34px
square secondary button per row that opens the row's action menu and is named
"Actions for <title>"; under the board look the row SHALL show no hover icons
and no inline text buttons.

#### Scenario: A row of the case list

- **GIVEN** a case list under the board look with title, type, status, assignee and deadline columns
- **WHEN** it renders in a browser
- **THEN** the card has radius 12px and no shadow, the header row is 600 weight on the hover ground, and each row ends in one 34px menu button

@e2e include Measure cell padding, the card radius and the row menu button against dossiq/DqZaken.

### Requirement: The footer sits inside the card

Under the board look `CnIndexPage` SHALL render the pagination as the table
card's footer (and under the card grid in the cards view): a 1px
`--cn-board-hairline` top rule, padding 12px 16px, 14px in
`--color-text-maxcontrast`, the count text at the start and the page numbers
at the end. `CnPagination` SHALL accept `variant: "board"` for this: the
count text reads `"{shown} of {total}"` plus the page's `config.footerNote`
when set; the page links are 34px squares, radius 8px, the current one
filled `--color-primary-element` with white weight 600 text, the others with
a 1px `--color-border` border; a labelled "Previous" before the numbers on
any page after the first and a labelled "Next" after them on any page before
the last. The board variant SHALL render no First, no Last, no page-size
select and no "Show more". The default variant SHALL render as before.

#### Scenario: Page one of three

- **GIVEN** 48 items, 20 per page, page 1, under the board look
- **WHEN** the footer renders
- **THEN** it reads "20 of 48" at the start and 1, 2, 3, Next at the end, inside the card, with 1 filled

#### Scenario: The default variant

- **GIVEN** the same list without the board look
- **WHEN** the footer renders
- **THEN** it shows First, Previous, the numbers, Next, Last and the page-size select, as before

@e2e include Assert the footer is a child of the table card and the absence of First, Last and the page-size select.

### Requirement: The count reads in the user's language

The table footer's count (`{shown} of {total}`), the compact pagination info
(`{from}–{to} of {total}`) and the board count line's default SHALL be the
library's translated strings; the Dutch catalogue SHALL read
`{shown} van {total}` and `{from}–{to} van {total}`. A page's own `countText`
SHALL go through the app's label lookup as before.

#### Scenario: A Dutch ticket list

- **GIVEN** a ticket index page under the board look for a Dutch user, 14 tickets, no `countText`
- **WHEN** it renders
- **THEN** the count line and the footer read "14 van 14"

@e2e include Read the footer count on pipelinq/PqTickets with the user language nl.

### Requirement: A system date can be a column

A table column SHALL accept `@self.created`, `@self.updated`,
`@self.published` or `@self.depublished` as its `key`. The cell SHALL show
the value from the row's `@self` block rendered as a date-time, unless the
column declares its own `type` or `format`. Other keys without a schema
property SHALL render as before.

#### Scenario: The receipts list

- **GIVEN** a receipts index page with the column `{ "key": "@self.created", "label": "Aangemaakt" }`
- **WHEN** it renders
- **THEN** the column "Aangemaakt" shows each receipt's creation date as a date

@e2e include Read the Aangemaakt column against pipelinq/PqKassabonnen.

### Requirement: The add header button carries a plus

Under the board look an `add` header button SHALL carry the `Plus` icon
before its label when the manifest names no `icon`. A named icon SHALL win.
The Nextcloud look SHALL draw the declared icon only.

#### Scenario: New request

- **GIVEN** a ticket index page under the board look with the header button `{ "action": "add", "variant": "primary", "label": "Nieuw verzoek" }`
- **WHEN** it renders
- **THEN** the primary button reads "+ Nieuw verzoek" with the plus icon before the label

@e2e include Read the primary header button's icon against pipelinq/PqTickets.

### Requirement: The header buttons keep the board button under any theme

Under the board look the index header's secondary buttons (Download and the
Actions menu) SHALL be 40px high with padding 0 14px, a 1px
`--color-border-dark` border, radius 8px, on `--color-main-background` in
`--color-main-text`, and the primary button 40px high with padding 0 16px,
no border, radius 8px, on `--color-primary-element`, whatever a theme sets
on secondary and primary buttons. The buildiq square SHALL keep its own
values.

#### Scenario: Download under the nldesign theme

- **GIVEN** a ticket index page under the board look and the nldesign theme with an `export` and an `add` header button
- **WHEN** it renders in a browser
- **THEN** Download is a 40px button with a grey border on white and the primary button has no border

@e2e include Measure the header buttons against pipelinq/PqTickets with the nldesign theme on.

### Requirement: A row title can be plain text

CnDataTable and CnIndexPage SHALL take `rowTitle`, `link` (the default) or
`plain`, and an index page SHALL accept it as `config.rowTitle`. Under the
board look `plain` SHALL draw the title column's title as 15px weight 700
text in `--color-main-text` without an underline, with the column's secondary
line 2px under it at 13px in `--color-text-maxcontrast`. The row SHALL stay
clickable. `link` SHALL draw the title as before. The Nextcloud look SHALL
ignore the key.

#### Scenario: The ticket list draws a plain title

- **GIVEN** a ticket index page under the board look with `config.rowTitle: "plain"` and a title column with a secondary line
- **WHEN** it renders in a browser
- **THEN** "Afvalpas werkt niet bij de container" is bold 15px text without an underline, "PQ-2026-0409" sits under it in 13px muted text, and a click on the row opens the ticket

@e2e include Measure the title cell against pipelinq/PqTickets.

#### Scenario: A page without the key

- **GIVEN** an index page under the board look without `rowTitle`
- **WHEN** it renders
- **THEN** the title is underlined as before

### Requirement: The title link underlines the title only

Under the board look the title column's secondary lines (the column's
`secondary` line and the matched file line) SHALL NOT be underlined, also
when the title is.

#### Scenario: The case list

- **GIVEN** the case list under the board look with a title column whose secondary line is "2026-0061 · M. de Graaf"
- **WHEN** it renders in a browser
- **THEN** "Parkeervergunningen binnenstad" is underlined and "2026-0061 · M. de Graaf" is not

@e2e include Read the computed text decoration of the secondary line against dossiq/DqZaken.

### Requirement: The row menu keeps its board border under any theme

Under the board look the row menu button SHALL be a 34px square with a 1px
`--color-border-dark` border, radius 8px, no padding, on
`--color-main-background`, whatever a theme sets on secondary buttons
(border colour, padding, minimum width). It SHALL never take the
`--color-primary-element` border.

#### Scenario: The ticket list under the nldesign theme

- **GIVEN** the ticket list under the board look and the nldesign theme
- **WHEN** it renders in a browser
- **THEN** every row ends in a 34px by 34px menu button with a grey border and three dots

@e2e include Measure the row menu button against pipelinq/PqTickets with the nldesign theme on.
