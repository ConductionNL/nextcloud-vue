# store-page Specification

## Purpose

The marketplace page's header lines up with its content, as on the board.

## Requirements

### Requirement: The store header sits flush under the board look

Under the board look, with the navigation open, the marketplace page SHALL take the board frame's padding, and its title,
description and controls SHALL start at the same left edge. While the navigation is closed the header SHALL keep the
56px inset that clears the navigation toggle. The Nextcloud look SHALL render as before.

#### Scenario: Navigation open

- **GIVEN** the marketplace page under the board look with the navigation open
- **WHEN** it renders
- **THEN** the title, the description and the search row start 28px from the page's left edge

### Requirement: The store page reads in the user's language

The marketplace page SHALL run its description through the app's translate, SHALL show a label for each kind of the default
vocabulary instead of its id (an app's own translation of the id winning), and every text the page itself writes
SHALL have a Dutch catalogue entry.

#### Scenario: The kind chips

- **WHEN** the page offers the default kinds
- **THEN** the chips read "All kinds", "App template", "Adapter", "Source template", "Configuration template" and "Agent template" in the user's language, and no chip shows an id

#### Scenario: The description

- **GIVEN** the manifest description has an entry in the app's catalogue
- **WHEN** the page renders
- **THEN** the lead paragraph is the translated text

### Requirement: Install and Update are the tonal card pill

In the board look a marketplace card's Install or Update action SHALL draw in the light primary tint with the light primary
ink, as the tonal pill, and the chosen lens chip SHALL draw without an edge. Open keeps the outlined button.

#### Scenario: PqStore

- **GIVEN** the marketplace page in the board look with an available item
- **THEN** its "Installeren" pill draws on the light primary tint (#eaf0f7 on Zuiddrecht) in the deep primary ink
- **AND** the "Alle" lens chip, chosen, has no border

### Requirement: The list narrows to the items that fit the active target

When `activeTarget` names a target, directly or through a `@workspace.<key>` token, the store page SHALL show only the
items that fit it: items the engine reports installed nowhere, installed without a target, or installed into that
target. The page SHALL show the filter as "Fits: {target}" with the target's label, and SHALL show every item again
when the user clears it. Without an active target, or with a token that resolves to nothing, the page SHALL show every
item and no filter.

#### Scenario: a bundle installed only into another world is hidden

- GIVEN targets "De Zuiderlanden" (w1) and "Nevelkust" (w2), and the active world w1
- AND the search answers `installed: { skills: ["w1"], theme: ["w2"], templates: [""] }` with an uninstalled `spells`
- THEN the page shows skills, templates and spells, and not theme
- AND the filter reads "Fits: De Zuiderlanden"

#### Scenario: the user clears the filter

- WHEN the user clears the filter
- THEN every item shows again and the filter is gone

#### Scenario: no active world

- GIVEN `activeTarget` is `@workspace.activeWorld?` and the workspace has no active world
- THEN every item shows and no filter is drawn

### Requirement: The install picker starts on the active target

When the active target is one of the targets, the install picker SHALL start on it; a target the user picks SHALL win.

#### Scenario: installing into the active world by default

- GIVEN targets w1 and w2, and the active world w2
- WHEN the administrator installs an item without touching the picker
- THEN the install body carries `target: "w2"`

### Requirement: An install can go into a chosen target

A store page with `targets` SHALL show a picker of those targets, the first chosen by default, and SHALL send the chosen
target's id as `target` in the install request body. A store page without targets SHALL send the install request as
before, without a body.

#### Scenario: a skill bundle into one world
- **GIVEN** a store page with `targets` read from the `setting` schema and the world Aldoria picked
- **WHEN** the reader installs a skill bundle
- **THEN** the install request body is `{ "target": "<Aldoria's id>" }`

### Requirement: A card says where its item is installed

When the store search answers with `installed`, a card whose item is installed into one or more targets SHALL read
"Installed in" followed by those targets' labels, or their ids where no label is known. An install without target
SHALL add no line. A whole install SHALL add its target to the card at once. Without `installed`, or with a malformed
one, no card SHALL show the line.

#### Scenario: a skill tree installed into one world

- GIVEN targets "De Zuiderlanden" (w1) and "Nevelkust" (w2)
- AND the search answers `installed: { skills: ["w1"] }`
- THEN the skills card reads "Installed in De Zuiderlanden"

#### Scenario: a second install adds its world at once

- GIVEN the skills card reads "Installed in De Zuiderlanden"
- WHEN the administrator installs it into Nevelkust and every part installs
- THEN the card reads "Installed in De Zuiderlanden, Nevelkust"

#### Scenario: an engine that does not report installs

- WHEN the search answers without `installed`
- THEN no card shows an "Installed in" line

### Requirement: REQ-STP-1 — The consuming app decides who sees Install

The marketplace page SHALL accept a `canInstall` prop that is `true`, `false` or `null`. When it
is `true` every remote card SHALL show an Install button. When it is `false` no card SHALL
show one, administrators included. When it is `null` or not passed, the page SHALL show
Install to administrators only, which is the behaviour before this change.

#### Scenario: A teacher the app allows sees Install

- **GIVEN** a signed-in user who is not an administrator
- **AND** the app passes `canInstall: true`
- **WHEN** the registry answers with one card
- **THEN** that card shows an Install button

#### Scenario: The app can hide Install from an administrator

- **GIVEN** a signed-in administrator
- **AND** the app passes `canInstall: false`
- **WHEN** the registry answers with one card
- **THEN** no card shows an Install button

#### Scenario: No answer from the app keeps the administrator rule

- **GIVEN** the app passes no `canInstall`
- **WHEN** a non-administrator opens the page
- **THEN** no card shows an Install button
- **AND** WHEN an administrator opens the page, every card shows one

### Requirement: REQ-STP-2 — The consuming app decides who sees Publish, and where it leads

The marketplace page SHALL accept a `canPublish` prop that is `true`, `false` or `null`, and a
`publishRoute` prop that is a route name (string) or a route location (object). The page
SHALL show a Publish button in its header only when `publishRoute` is set AND publishing
is allowed: `canPublish` is `true`, or `canPublish` is `null` and the user is an
administrator. Choosing Publish SHALL navigate to `publishRoute`; a string SHALL be read as
a route name. The page SHALL NOT send anything to a registry itself: publishing is the
app's own surface.

#### Scenario: A team lead the app allows sees Publish

- **GIVEN** a non-administrator
- **AND** the app passes `canPublish: true` and `publishRoute: "CoursePackageExport"`
- **WHEN** the page renders
- **THEN** the header shows a Publish button
- **AND** WHEN the user chooses it, the router navigates to the route named `CoursePackageExport`

#### Scenario: A teacher the app does not allow sees no Publish

- **GIVEN** the app passes `canPublish: false` and a `publishRoute`
- **WHEN** an administrator or anyone else opens the page
- **THEN** the header shows no Publish button

#### Scenario: No route means no Publish button

- **GIVEN** the app passes `canPublish: true` and no `publishRoute`
- **WHEN** the page renders
- **THEN** the header shows no Publish button

#### Scenario: An app that sets none of the new props renders as before

- **GIVEN** an app page that passes only `app`, `title` and `description`
- **WHEN** an administrator opens it
- **THEN** remote cards show Install and the header shows no Publish button

### Requirement: REQ-STP-3 — Visibility is presentation, not authorization

The component documentation SHALL state that `canInstall` and `canPublish` hide or show a
button and nothing more, and that the app's install and publish endpoints SHALL enforce
the same rule server-side. Install requests SHALL keep going to the declaring app's own
endpoint, unchanged.

#### Scenario: The install call is unchanged when the app allows a non-administrator

- **GIVEN** a non-administrator and `canInstall: true` on app `learniq`
- **WHEN** the user installs the card `course-package-demo`
- **THEN** the page posts to `/apps/learniq/api/store/items/course-package-demo/install`
- **AND** it renders the report the app returns, as for an administrator

### Requirement: A board-look store card shows its state and its action as drawn

Under the board look every catalogue card MUST show a state pill under its kind line: Installed, Update, or Available for an item that is not installed. Install and Update MUST be soft pill buttons, and Open MUST be an outlined button.

#### Scenario: an item that is not installed

- GIVEN a registry item that is not installed
- WHEN the board-look marketplace page shows its card
- THEN the pill under the kind line reads Available
- AND the footer action reads Install as a soft pill button

### Requirement: The board-look store page reads and spaces as drawn

Under the board look the first lens MUST read "Alle" in Dutch and the search MUST be a field with a magnifier and the placeholder "Zoek in de store". The header MUST follow the index page header, and the side column MUST be 260px wide, 20px from the cards.

#### Scenario: the Dutch store page

- GIVEN a Dutch user on the board-look marketplace page
- WHEN the page opens
- THEN the first lens reads Alle with its count
- AND the search field shows the placeholder Zoek in de store

### Requirement: The board-look store page shows lenses and a side column

Under the board look the marketplace page MUST offer lens chips with counts for all items, installed items, items with an update, and each kind the app names in `kindLenses`. It MUST also show a side column listing the installed items with their versions, the last registry check with the number of waiting updates and a Check now action, and the items that ship with the app.

#### Scenario: the store with two updates

- GIVEN a registry with nine items, five installed, two with an update and three of kind connector
- WHEN the board-look marketplace page opens
- THEN the chips read All 9, Installed 5, Updates available 2, Connectors 3
- AND the side column lists the five installed items, two with an Update pill
- AND Check now asks the registry again

### Requirement: The board store offers a lens per category

Under the board look, with `categoryLenses` set, the store page MUST show after the All, Installed and Updates available lenses one lens per category the served items carry (`category`, a string or a list of strings), sorted by name, each with the number of items in it. Choosing one MUST show only the items of that category. Without `categoryLenses` no category lens MUST show.

#### Scenario: a register with two categories

- GIVEN a register serving three Intranet items and one Management item
- WHEN the board-look store page opens with `categoryLenses`
- THEN the lenses read All 4, Installed, Updates available, Intranet 3, Management 1
- AND choosing Management shows one card

### Requirement: The board store pages its cards

Under the board look, with `pageSize` set to n, the store page MUST show at most n cards at a time and, when there are more, a pager with Previous, "Page x of y" and Next. Choosing another lens or receiving a new answer MUST return to the first page.

#### Scenario: twenty-three templates, eight per page

- GIVEN a register serving 23 items and `pageSize` 8
- WHEN the page opens
- THEN 8 cards show and the pager reads Page 1 of 3
- AND Next shows the next 8

### Requirement: The board store names the connected register

Under the board look, with `banner` set, the store page MUST show above the lenses the register the items response names (`registry.name`, else its address), its address without the scheme, when it was last checked (`checkedAt`) and whether it answered (Connected, or Not reachable). Whoever may not install MUST read that only administrators install for the whole organisation (or the app's `installNote`). Without a configured register the banner MUST say no register is connected and link to `settingsUrl`, and no lenses or cards MUST show.

#### Scenario: a connected register for a non-administrator

- GIVEN the register "VNG dashboardregister" at https://register.vng.nl/dashboards answered
- WHEN a user who may not install opens the page
- THEN the banner reads VNG dashboardregister, register.vng.nl/dashboards, Last checked and Connected
- AND it says only administrators install for the whole organisation

#### Scenario: no register

- GIVEN no register is configured
- WHEN an administrator opens the page
- THEN the banner says no register is connected and links to the app's settings
- AND no cards and no lenses show

### Requirement: A board store card shows its widgets and its usage

Under the board look a card MUST show, beside its version, the number of widgets (`widgets`) and how many organisations use it (`usage`) when the item reports them, and nothing for either when it does not.

#### Scenario: a template with six widgets used by twelve organisations

- GIVEN an item with `widgets` 6 and `usage` 12
- WHEN its card shows
- THEN the footer reads 6 widgets and Used by 12 organisations

### Requirement: The store page publishes through a dialog

When the app is `publishable`, Publish MUST open a dialog. It MUST offer the app's kinds and, for the chosen kind, the local configuration the app lists. It MUST post the item and the chosen objects to the app's publish route, and say what to do when the publish does not succeed.

#### Scenario: publish a pipeline template

- GIVEN the pipeline "Woo-vragen" is listed for kind pipeline
- WHEN the user names the item "Pipeline voor Woo-vragen", ticks "Woo-vragen" and publishes
- THEN the app receives the item with slug "pipeline-voor-woo-vragen", kind pipeline and version 1.0.0, and the object it carries
- AND the page searches the store again

#### Scenario: no registry

- GIVEN the app has no marketplace registry
- WHEN the user publishes
- THEN the dialog says that an administrator connects one under Administration settings

### Requirement: A store page draws its other sources as sections

A store page MAY declare `sections`, each with an id, a title and an app route that lists its items. The page MUST draw every section with an id and a route as its own titled section under the registry results, read from that route, with the item fields the section maps onto a card. The search text MUST narrow the section cards too, or, for a section that declares `queryParam`, MUST be sent to its route under that name. The item paths a section lists as `meta` MUST show as chips on its cards. A card action MUST appear only for a reader the app lets install, and MUST be handed to the app as `section-select` with the section id and the item: the page never performs an install itself (ADR-080 Decision 3). A section that declares an `actionRoute` MUST also send the reader to that route, filled from the item with each value URL-encoded. A section that cannot be read MUST say so; a section declared `hideWhenEmpty` with nothing to show MUST be left out.

#### Scenario: a gallery with a GitHub section

- GIVEN a store page with the section "Apps on GitHub" over `/apps/buildiq/api/shop/github/search`
- WHEN the page loads
- THEN the section "Apps on GitHub" lists the apps that route returns, under the store results

#### Scenario: the app performs the card action

- GIVEN an administrator on that page
- WHEN they click the action of the card "Timesheets"
- THEN the page emits `section-select` with section `github` and the item, and calls no install route itself

#### Scenario: a section card leads to the app's own route

- GIVEN the section "Built-in templates" with action route `/templates/{key}/use`
- WHEN the reader clicks the action of the template with key `case-intake`
- THEN the page goes to `/templates/case-intake/use`

#### Scenario: an empty optional section

- GIVEN a section "Shared catalogue" declared `hideWhenEmpty` whose route returns no items
- WHEN the page loads
- THEN no "Shared catalogue" section is drawn
