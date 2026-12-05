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
