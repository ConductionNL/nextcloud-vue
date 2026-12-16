# board-tabs-overflow-in-actions Specification

## Purpose

TBD - created by archiving change board-menu-tab-icons. Update Purpose after archive.

## Requirements

### Requirement: Board menu tabs show their icon

A tab listed in the board-look Actions menu SHALL show its icon (the tab's
`icon`, else its widget's `icon`) in front of its label. A tab without an icon
SHALL show its label alone.

#### Scenario: Notities in the case Actions menu
- GIVEN a board-look tabs widget whose overflow tab Notes declares `icon: "NoteTextOutline"`
- WHEN the Actions menu lists it
- THEN the item draws the NoteTextOutline icon before "Notes"

### Requirement: Board tabs list their overflow in the Actions menu

In the board look CnTabsWidget SHALL move a tab out of the strip when it says `overflow: true`, when `hideEmpty` is set
and its count is 0, or when `maxVisibleTabs` places are taken. The activity (History) tab SHALL stay in the strip and
SHALL hold one of the `maxVisibleTabs` places. The tabs out of the strip SHALL be listed, in strip order, at the top of
the strip's Actions menu, and the strip SHALL draw no "More" button. With `showActions: false` the menu SHALL still
render while it has tabs to list, holding only those tabs. Outside the board look the behaviour SHALL be unchanged.

#### Scenario: Board DqZaakMeer

- **GIVEN** a case tabs widget in the board look with five pinned tabs and three `overflow` tabs
- **THEN** the strip reads Overview, Files, Contact, Tasks, History
- **AND** the Actions menu starts with the three overflow tabs
- **AND** no "More" button is drawn

#### Scenario: maxVisibleTabs in the board look

- **GIVEN** five tabs, the last the activity, and `maxVisibleTabs: 3`
- **THEN** the strip reads the first two tabs and History, and the other two are in the Actions menu

### Requirement: An opened overflow tab joins the strip before the last tab

A tab picked from the Actions menu SHALL open, SHALL be drawn in the strip just before the last pinned tab while it is
open, SHALL take focus, and SHALL leave the menu while it is open. CnTabs SHALL offer this as `overflowInNavEnd`.

#### Scenario: Board DqZaakBesluiten

- **GIVEN** the DqZaakMeer strip
- **WHEN** the user picks Decisions from the Actions menu
- **THEN** the strip reads Overview, Files, Contact, Tasks, Decisions, History with Decisions selected

### Requirement: A separate More tabs control on request

With `content.overflowMenu: "separate"`, a board-look CnTabsWidget SHALL list the tabs that are not in the strip under a control of their own beside the Actions menu, named by `moreLabel` or "More tabs", and the Actions menu SHALL list no tabs. A tab picked there SHALL join the strip before the last tab, as from the Actions menu. Without the key (or with `"actions"`) the tabs SHALL stay at the top of the Actions menu.

#### Scenario: The case page separates tabs from acts (dossiq#5373)

- **GIVEN** a board-look tabs widget with five pinned tabs, three overflow tabs and `overflowMenu: "separate"`
- **WHEN** the page renders
- **THEN** a "More tabs" control lists Notes, Decisions and Archiving, and the Actions menu lists none of them
- **AND** picking Decisions puts it in the strip before History
