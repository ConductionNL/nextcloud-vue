# app-nav Specification

## Purpose

The My views heading leads to where its entries are changed.

## Requirements

### Requirement: The My views heading opens the views settings

The My views menu caption SHALL carry a pencil that opens the user settings dialog. A caption with
`action: "user-settings"` SHALL draw that pencil as a button calling cnOpenUserSettings.

#### Scenario: DqZijbalk

- **WHEN** a user presses the pencil beside "Mijn weergaven"
- **THEN** the user settings dialog opens, with its "Views in my menu" section

### Requirement: Every app menu ends with My views

When the manifest has a page that offers saved views, CnAppRoot SHALL end the menu's main entries with a "My views" caption followed by one entry per pinned view (linking to its page with `?savedView=<id>`), after every other main entry and so above the footer entries. With no pinned view the caption SHALL be followed by one muted line, without a link, saying how to add a view. An app without saved views SHALL get no section.

#### Scenario: A pinned view

- **GIVEN** an app whose menu has Dashboard, Cases and Contacts, a Help footer entry, and the pinned view "Mine, overdue" on Cases
- **WHEN** the menu renders
- **THEN** "My views" and "Mine, overdue" follow Contacts, and Help stays in the footer

#### Scenario: Nothing pinned

- **GIVEN** the same app with no pinned view
- **WHEN** the menu renders
- **THEN** "My views" ends the menu with the line "Zet een weergave in het menu via Filters"

#### Scenario: A main entry without an order (dossiq#5289)

- **GIVEN** the same app with a main entry Archive that carries no `order`
- **WHEN** the menu renders
- **THEN** Archive renders above "My views", and in the board look the group sits at the bottom of the list, just above the footer entries, as DqSidebar draws it

### Requirement: Default views from the user delta join the page defaults

`mergeManifestDelta` SHALL merge an index page's `defaultSavedViews` by `slug`: a delta entry with a new slug SHALL be added, one with an existing slug SHALL patch it, and `$op: "remove"` SHALL delete it. A menu entry `default:<slug>` SHALL resolve against the merged list, so a default view that arrives through the per-user `/api/manifest` delta stays in the menu.

#### Scenario: Case type pins

- **GIVEN** a Cases page shipping the default view `woo-requests`, and a user delta adding `pin-objection` and `pin-complaint`
- **WHEN** the manifest merges
- **THEN** the page has all three default views, and the user's menu entry `default:pin-objection` stays

### Requirement: A closed menu group builds its entries when it opens

A menu group (an entry with visible `children[]`, in the main list or in the Settings foldout) SHALL build its child
entries only while it is open. A closed group SHALL still show its collapse toggle, and SHALL show its children,
ordered and filtered as before, as soon as it opens: by its toggle, by a title click, or because the current page is
one of its children. Closing it again MAY remove the child entries from the page.

#### Scenario: A closed group on page load
- **GIVEN** a menu with the closed group Settings holding Organisations, Sources and Webhooks, and the open group Data holding Registers and Schemas
- **WHEN** the Registers page loads
- **THEN** Registers and Schemas are in the menu, Organisations, Sources and Webhooks are not built, and Settings shows its collapse toggle
- @e2e exclude {render cost; covered by tests/components/CnAppNavClosedGroups.spec.js}

#### Scenario: Opening the closed group
- **GIVEN** the same menu on the Registers page
- **WHEN** the reader opens Settings
- **THEN** Organisations, Sources and Webhooks are listed under Settings, in their manifest order
