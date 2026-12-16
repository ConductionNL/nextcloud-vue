# settings-board-look

**Status**: implemented
**Scope**: nextcloud-vue
**Archived changes**: [admin-settings-lazy-tabs](../../changes/archive/2026-12-05-admin-settings-lazy-tabs/), [admin-settings-tabs](../../changes/archive/2026-12-05-admin-settings-tabs/)

## Purpose

An admin page with expensive tabs loads one tab at a time without wrapping each tab in its own condition.

## Requirements

### Requirement: The admin shell can mount only the open tab

With `lazyTabs`, CnAdminSettingsShell SHALL mount a tab's `tab-<id>` slot only while that tab is open, and SHALL
unmount it when another tab opens. Without `lazyTabs` it SHALL keep every panel mounted, as before.

#### Scenario: Only the open tab is mounted

- **GIVEN** an admin shell with three tabs and `lazyTabs`
- **THEN** only the first tab's panel content is mounted
- **WHEN** the reader opens the second tab
- **THEN** its panel content mounts and the first tab's unmounts

#### Scenario: A revisited tab mounts afresh

- **GIVEN** a reader who opened the second tab and went back to the first
- **THEN** the first tab's panel content has mounted twice

#### Scenario: The address names a tab

- **GIVEN** an address with `?tab=<third>` and `lazyTabs`
- **THEN** only the third tab's panel content is mounted

#### Scenario: Without lazyTabs

- **GIVEN** an admin shell with three tabs and no `lazyTabs`
- **THEN** every tab's panel content is mounted, as before

### Requirement: The admin shell can draw a tab strip

`CnAdminSettingsShell` SHALL accept `tabs` as `[{ id, label, count? }]` and, when it holds at least one tab, SHALL draw a tab strip directly under the header with one tab per entry and its count after the label. The panel of a tab SHALL be the app's `tab-<id>` slot. The version card, the credential broker and the default slot SHALL show only while the first tab is open. The open tab SHALL be the one the address names in the `tabQueryKey` query parameter (default `tab`), else the first. Opening a tab SHALL write its id to that parameter without adding a history entry and SHALL emit `tab-change` with the id. The strip SHALL follow the WAI-ARIA tabs pattern, with the arrow keys, Home and End moving between tabs. Under the board look a panel's settings sections SHALL be cards on the shell's grid. Without `tabs` the shell SHALL render as before.

#### Scenario: Shillinq settings with three tabs

- **GIVEN** a shell with tabs Algemeen, Verplichte velden (12) and Koppelingen (5)
- **THEN** the strip under the header reads "Algemeen", "Verplichte velden 12" and "Koppelingen 5", with Algemeen open and the version card shown
- **WHEN** the reader presses ArrowRight on the open tab
- **THEN** Verplichte velden is open and focused, the address reads `?tab=velden`, and the version card is gone

#### Scenario: A link to a tab

- **GIVEN** the address `/settings/admin/shillinq?tab=velden`
- **WHEN** the page loads
- **THEN** Verplichte velden is the open tab

### Requirement: The admin shell can draw an underline tab strip

`CnTabs` SHALL accept `variant: "underline"`, drawing each tab as a label without a fill or a frame on the strip's rule, 44px high, with a 3px bottom border that is the primary colour on the open tab and transparent on the others, the open tab bold. The strip SHALL wrap onto a further row instead of scrolling. `CnAdminSettingsShell` SHALL accept `tabsVariant` (`line` or `underline`, default `line`) and pass it to its strip as `variant`. Without `tabsVariant` the shell SHALL draw the folder strip as before. Roles, keyboard behaviour, the address and the first-tab chrome SHALL be the same in both.

#### Scenario: Launchpad's admin page with an underline strip

- **GIVEN** a shell with `tabsVariant: "underline"` and tabs Algemeen, Sjablonen and Delen
- **THEN** the open tab Algemeen has a 3px primary bottom border and no fill, and Sjablonen has a transparent bottom border
- **WHEN** the reader presses ArrowRight on the open tab
- **THEN** Sjablonen is open and underlined, and the address reads `?tab=sjablonen`

#### Scenario: The default stays folder tabs

- **GIVEN** a shell with `tabs` and no `tabsVariant`
- **THEN** the strip is the folder strip it drew before

### Requirement: The admin shell provides the cell formatters

`CnAdminSettingsShell` SHALL provide `cnFormatters` to everything inside it: the built-in formatters, overridden by an ancestor's `cnFormatters` when one is provided, overridden by the shell's `formatters` prop. A formatter id a column names SHALL then resolve on an admin page that no `CnAppRoot` wraps.

#### Scenario: A relative date on an admin page

- GIVEN an admin page with a table column `formatter: "relativeDate"` and no `CnAppRoot`
- WHEN the shell renders the column
- THEN the cell resolves `relativeDate` from the shell's `cnFormatters`, not the raw ISO value

#### Scenario: The app's own formatter

- GIVEN `formatters: { caseTypeTitles: fn }` on the shell
- THEN `cnFormatters.caseTypeTitles` is that function, and the built-ins stay available

### Requirement: The admin settings shell hands its look to what it holds

CnAdminSettingsShell SHALL provide the look it resolves (its own `look` prop, else the injected `cnLook`, else `nextcloud`) as `cnLook`, so its CnVersionInfoCard and any component in its slots that follows `cnLook` SHALL draw in the shell's look without the app providing one.

#### Scenario: An admin page with no CnAppRoot

- **GIVEN** an admin settings page with no CnAppRoot, and CnAdminSettingsShell told `look: "board"`
- **WHEN** the shell renders its version card
- **THEN** the version card draws the board facts and footer

#### Scenario: No look

- **GIVEN** CnAdminSettingsShell with no `look` and no provided `cnLook`
- **WHEN** it renders
- **THEN** the version card draws the Nextcloud look, as before

### Requirement: An admin page reads in the user's language without the app registering

CnAdminSettingsShell and CnVersionInfoCard SHALL register the library's translation catalogue for the current language
when the page has not registered it yet. A page that already registered it SHALL not register it again.

#### Scenario: A Dutch admin page whose entry never registered the catalogue

- **GIVEN** a Dutch user and an admin entry that never calls `registerTranslations()`
- **WHEN** the shell and its version card render
- **THEN** the version card reads "Naam van de app", "Bijgewerkt" and the footer "Ondersteuning"

### Requirement: The admin shell can remember the last tab

With `tabStorageKey`, CnAdminSettingsShell SHALL store the id of each tab the reader opens under that key, and SHALL open
on the stored tab when the address names no tab. A tab named in the address SHALL win. Without `tabStorageKey` the
shell SHALL store and read nothing. A shell that opens on a tab other than the first SHALL emit `tab-change` with
that tab's id once when it mounts.

#### Scenario: Back on the admin page

- **GIVEN** an administrator opened the "Sharing" tab last time
- **WHEN** they open the admin page without `?tab=`
- **THEN** the "Sharing" tab is open

### Requirement: A tab can hold its own tab strip

When a shell tab declares `tabs`, `CnAdminSettingsShell` SHALL draw a second tab strip in that tab's panel, after its `tab-<id>` slot, with each tab's label and count, in the shell's look and variant, named after the tab. Each inner panel SHALL be the `tab-<id>-<subId>` slot. The first inner tab SHALL be open unless the address names another (`?<subTabQueryKey>=<subId>`); opening one SHALL write it to the address and emit `sub-tab-change` with both ids. With `lazyTabs` only the open inner panel SHALL be mounted. A tab without `tabs` SHALL render as before.

#### Scenario: Klantportaal

- **GIVEN** the tab Klantportaal with inner tabs Portalen (3) and Auditlog (1284)
- **WHEN** the administrator opens Auditlog
- **THEN** the address reads `?tab=portal&subtab=audit` and a reload opens Auditlog again

### Requirement: Support can be its own card at the end

With `supportPosition: "end"` `CnAdminSettingsShell` SHALL draw the support and SLA lines as a wide settings card after every other section of the first tab, and SHALL NOT draw them in the version card. In the board look that card SHALL be one row: the title, then the lines, wrapping in a narrow window. With the default `card`, or `showSupport` false, the page SHALL render as before.

#### Scenario: Pipelinq's admin page

- **GIVEN** the shell in the board look with `supportPosition: "end"`
- **THEN** the last card reads "Ondersteuning", the support address and the SLA address, across the full width

### Requirement: The board version card draws the configured version

In the board look `CnVersionInfoCard` SHALL always draw the "Configured version" row, reading the configured version or "Unknown" when the app passes none. The default look SHALL draw the row only for a value.

#### Scenario: No configured version passed

- **THEN** the board version card reads "Ingestelde versie: Onbekend"

### Requirement: A board settings card keeps the board's rhythm

In the board look a settings card SHALL set its Save 16px under the last row, radio options 49px apart with their description under the label, labelled selects and text fields 79px apart, a sub-heading on one 1.3 line and a switch row 36px high.

#### Scenario: DqBeheerinstellingen
- THEN every card starts within 4px of the board's position

### Requirement: A board admin settings card spaces its title and description as the board does

Under the board look an NcSettingsSection that is a card of CnAdminSettingsShell SHALL have 20px 22px padding and a 17px bold title, and a note card directly in the card SHALL add no margin of its own, so the card's gap is the only space between its title group and its content. The description of a CnAdminSettingsShell card SHALL start `descGap` px under the title (default 4px, as PtBeheerinstellingen draws it), and the card's content SHALL start 10px further under the description (14px by default).

#### Scenario: Configuratie
- **GIVEN** dossiq's System tab in the board look, its shell with `descGap: 6`
- **THEN** "In welk register Dossiq zaken bewaart …" starts 6px under "Configuratie" and the Register field 16px under it

#### Scenario: PtBeheerinstellingen
- **GIVEN** a shell without `descGap`
- **THEN** the description starts 4px under the title and the note card 14px under it

#### Scenario: Aanmelden op het portaal

- **GIVEN** CnAdminSettingsShell told `look: "board"` holding an NcSettingsSection "Aanmelden op het portaal" with a description and a success note card
- **WHEN** the card renders
- **THEN** the description starts 4px under the title, the note card starts 14px under the description, and the card ends 20px under the note card

### Requirement: A board settings card's subtitle runs the card's width

In the board look a settings section's name and description SHALL have no max-width.

#### Scenario: Eerste keer
- THEN the subtitle wraps at the card's edge, not at 900px

### Requirement: A settings card's first line sits under the subtitle as on the board

In the board look the hints toggle and a settings switch SHALL have a -8px block margin, a status note in a settings field SHALL have no margin, and a section's detailed description SHALL read 14px muted at 1.5 with no margin.

#### Scenario: Zaak-e-mail
- THEN "Uitleg tonen" reads about 16px under the subtitle

### Requirement: A plain settings table's body rows are 42px and row headers read as cells

In the board look a plain settings table's body cells SHALL use a 1.2 line height, and a `tbody th` SHALL be 600 in the main ink on no ground.

#### Scenario: Vereisten
- THEN "PHP 8.3 of hoger" reads 600 ink on white

### Requirement: A plain table in a settings card reads as a board settings table

In the board look a `table` in a settings section that is not a CnDataTable SHALL draw 14px text, head cells with 10px 12px padding, muted 600 labels on the board's head ground, and body cells with 10px 12px padding in the main ink.

#### Scenario: ZGW API mapping
- THEN "ZGW-bron" reads 14px 600 muted and "Catalogus" 14px ink

### Requirement: A board settings card's Save is ready to press

In the board look CnSettingsFieldsSection's Save SHALL be disabled only while saving; with nothing changed a save SHALL send no request.

#### Scenario: Pristine card
- THEN "Opslaan" reads as the primary button, and pressing it sends nothing

### Requirement: a select in a board settings card has its label above the control

In a board settings card a labelled NcSelect MUST make room above itself for its label, and the label MUST stand above the control without overlapping what stands above the select. The text-field label rules MUST NOT apply to a select's inner field.

#### Scenario: the Register select on DqInstellingen
- GIVEN a settings card with a text field followed by a labelled select
- THEN the select's label sits between the text field and the select, 14px/600

### Requirement: A single-line field on its own row is at most 560px

In the board look a text, password, secret, number, e-mail, URL, select or date field in a one-column CnSettingsFields grid SHALL have a max-width of 560px.

#### Scenario: Financiële integratie
- THEN the callback secret field is 560px wide, its hint under it

### Requirement: A strong settings cell draws its name 15px bold

In the board look a `cn-cell--strong` cell in a settings card SHALL be 400 with its value 15px 700.

#### Scenario: Koppelingen
- THEN "ZGW API's" reads 15px bold and its description 14px muted

### Requirement: A settings switch or radio starts at the content edge

In the board look a switch or radio inside CnSettingsFields SHALL have no inline content padding, with a 12px gap after a switch and 10px after a radio.

#### Scenario: AI-ondersteunde verwerking
- THEN the switch's left edge lines up with the field labels below it

### Requirement: A settings table head is 42.5px in the board look

A CnDataTable on a settings card SHALL draw its head cells 42.5px high in the board look.

#### Scenario: VTH activities
- GIVEN DqVthInstellingen's "Activiteiten uit het Omgevingsloket" table
- THEN its head is 42.5px high

### Requirement: A settings card's hint and advanced toggles are text links

In the board look the hints toggle and the advanced disclosure button SHALL be 25px high with no inline padding and no corner radius.

#### Scenario: Zaak-e-mail
- THEN "Uitleg tonen" and "Geavanceerd" are 25px text links

### Requirement: A settings card head centres its title and draws its explanations toggle as a link

In the board look a settings card with title-row actions and no description SHALL centre its title on the actions, and the explanations toggle SHALL have no inline padding.

#### Scenario: Inspectiechecklists
- THEN the title's middle lines up with the middle of "Checklist toevoegen"

### Requirement: A board switch is a 38x22 pill

In the board look a switch SHALL draw a 38x22 pill with an 18px knob, the primary fill when on and the field grey when off.

#### Scenario: AI-ondersteunde verwerking
- THEN the switch is 38x22 with its knob at the end when on

### Requirement: The board version card spans the settings grid

Under the board look CnVersionInfoCard SHALL render as a wide settings section, spanning the whole settings grid, unless it is told `wide: false` (on the shell: `versionCardWide: false`). Without the board look it SHALL render as before.

#### Scenario: larpinq's admin page

- **GIVEN** CnAdminSettingsShell in the board look with its version card and two sections
- **WHEN** the page renders
- **THEN** the version card spans the whole width of the grid

#### Scenario: An app that keeps the card in the grid

- **GIVEN** CnAdminSettingsShell in the board look told `versionCardWide: false`
- **WHEN** the page renders
- **THEN** the version card takes one column of the grid, as before

### Requirement: The admin settings header shows the path

Under the board look, CnAdminSettingsShell with `breadcrumbs` SHALL draw them under the title as a breadcrumb
navigation, separated by "/", the last as the current page, followed by "·" and `breadcrumbNote` when set, in place
of the description. Without `breadcrumbs` the description SHALL show as before.

#### Scenario: Launchpad admin

- **GIVEN** a shell with `look: "board"`, title "Launchpad-beheer: algemeen", breadcrumbs Beheerinstellingen (link), Launchpad, Algemeen and note "geldt voor de hele organisatie"
- **WHEN** the page renders
- **THEN** the title is followed by "Beheerinstellingen / Launchpad / Algemeen · geldt voor de hele organisatie", and the Documentatie button sits on the right

### Requirement: A shell told the board look draws it without a CnAppRoot

A CnAdminSettingsShell whose own `look` is `board` SHALL carry the board look class, so its header, grid and cards
take the board look on an admin page that no CnAppRoot wraps.

#### Scenario: Two cards in a row

- **GIVEN** a shell with `look: "board"` on a 1300px page, outside any CnAppRoot, holding two sections
- **WHEN** the page renders
- **THEN** the two sections are cards side by side

### Requirement: A wide section is not capped at 900px

Under the board look, a CnSettingsSection with `wide` SHALL be as wide as its place, without NcSettingsSection's
900px cap on the section, its name or its description.

#### Scenario: The setup banner spans the page

- **GIVEN** the shell above holding a `wide` section
- **WHEN** the page renders at 1300px
- **THEN** the section is wider than 1000px

### Requirement: Sections inside a wrapping element are cards

Under the board look, a direct child of CnAdminSettingsShell whose own children are settings sections SHALL take no
box, and those sections SHALL be grid items drawn as cards, as the shell's direct sections are. A direct child that
holds no sections SHALL keep spanning the grid.

#### Scenario: Decidiq settings component

- **GIVEN** a shell with `look: "board"` whose default slot is one element holding the sections Organisatie and Register
- **WHEN** the page renders
- **THEN** Organisatie and Register are cards with a border and the page background, side by side in the grid

### Requirement: The version card can follow the app's sections

CnAdminSettingsShell SHALL take `versionCardPosition`, `start` or `end`, default `start`. With `start` the version card
and the organisation credential broker SHALL render above the app's sections, as before. With `end` the app's sections
SHALL render first and the version card and the credential broker after them, in the markup, so the keyboard order
follows. The app's sections SHALL render once.

#### Scenario: Decidiq admin page

- **GIVEN** a shell with `look: "board"`, `versionCardPosition: "end"` and an Organisatie section
- **WHEN** the page renders
- **THEN** the Organisatie card comes first in the grid, and the version card with Re-import and Run setup wizard follows it

### Requirement: A settings card labels its text fields above the control

In the board look, an `NcTextField`, `NcInputField` or `NcTextArea` with its label inside, placed in a settings section, SHALL draw that label above the control at 14px and weight 600 in the main text colour, with room above the field for it, and SHALL show its placeholder at rest. A field with its label outside, and every field in the default look, SHALL render as before. `CnSettingsSection`'s `#actions` slot SHALL render before the section content, where the board look places it at the end of the title row.

#### Scenario: Leadbeheer

- **GIVEN** pipelinq's Leadbeheer card in the board look with an `NcTextField` labelled "Verouderd na (dagen)"
- **THEN** the label sits above the input, not inside its border
- **AND** the label still names the input for a screen reader

### Requirement: A linked cell in a settings table reads in the text ink

In the board look a linked cell (`widget: "link"`) in a table inside an admin settings card SHALL use the main text colour and an underline, not the page's link colour.

#### Scenario: A connection's name
- GIVEN the Integraties tab's connections table in the board look
- THEN "Kadaster (BRK) en WOZ" reads in the text ink, underlined

### Requirement: The board version card is compact

In the board look without new props the version card SHALL render as before (PqBeheer: an "Application name" row, 14px facts, a rule above the buttons, a disabled "Up to date" button, a primary re-import, the support footer and the description "Information about the current {app} installation"). With `compact` it SHALL show no application name row, the configured version ("Unknown" without one) followed by ", up to date" when the app tracks updates and is up to date, the update button only while an update is due, 15px facts, and its buttons under the facts without a rule; inside `CnAdminSettingsShell` the description SHALL default to "About this {app} installation.", support SHALL be one "Support" row reading the support address, "for an SLA" and the SLA address, and re-import SHALL be a secondary button. `showAppName`, `actionsDivider` and `inlineUpToDate` SHALL switch the application name row, the rule and the inline state one by one. The default look SHALL render as before.

#### Scenario: Dossiq's admin page

- **GIVEN** dossiq's shell in the board look with `compact`, up to date at 0.4.47, with the setup wizard on
- **THEN** the card reads "Over deze Dossiq-installatie.", "Versie 0.4.47", "Ingestelde versie 0.4.47, bijgewerkt", "Ondersteuning support@conduction.nl, voor een SLA sales@conduction.nl"
- **AND** below them the secondary buttons "Configuratie opnieuw importeren" and "Installatiewizard starten"

### Requirement: The admin page can fix its columns

With `sectionColumns: 1` the board admin page and its tab panels SHALL lay the section cards in one column, and with `2` in two, folding to one below 900px. Without it the page SHALL keep fitting 420px columns.

#### Scenario: Dossiq

- **GIVEN** `sectionColumns: 1`
- **THEN** every card takes the full width, one under the other

### Requirement: The admin chrome reads in the reader's language

The version card's field labels and update button, the admin shell's titles, support footer and action labels, and the register mapping's column head, busy states and errors SHALL be translated through the library catalogue, with Dutch entries in `l10n/nl.json`. An app's `labels` on the version card SHALL replace only the labels it names.

#### Scenario: Pipelinq for a Dutch reader

- **GIVEN** the reader's language is Dutch
- **THEN** the version card reads "Naam van de app", "Versie", "Ingestelde versie" and "Bijgewerkt", the footer reads "Ondersteuning", and the register mapping's column reads "Soort object"

### Requirement: No header button covers a card title

Under the board look a settings section whose header carries actions SHALL lay out its title and the actions side by side so a long title wraps beside them, and in a card narrower than 520px SHALL put the actions under the title and description. No button SHALL overlap the card title.

#### Scenario: A register mapping in half the grid

- **GIVEN** a register mapping with a long title, a save and a re-import button, in half of the admin grid
- **THEN** neither button overlaps the title

### Requirement: The board working calendar draws its month first

In the board look the working calendar's month title SHALL come first in its head, start-aligned, with the month buttons after it and a -8px block margin on those buttons.

#### Scenario: Werkdagen en feestdagen
- THEN the month name starts at the content edge, with the arrows after it

### Requirement: The admin settings shell takes the board header

Under the board look `CnAdminSettingsShell` SHALL render its title as an h1 of
28px, weight 700, line height 1.2, with the description under it at 15px in
`--color-text-maxcontrast`, 6px apart, and SHALL NOT render
`NcSettingsSection`'s documentation icon. When `docUrl` is set the header
SHALL render a labelled secondary "Documentation" link-button on the title
row; admin settings pages draw no buildiq square. The shell SHALL lift its 900px
maximum width to `var(--cn-board-content-max-width)`.

#### Scenario: The pipelinq settings header

- **GIVEN** the pipelinq admin settings under the board look with a `docUrl`
- **WHEN** the page renders in a browser
- **THEN** the title row reads "Pipelinq settings", then Documentation at the end, no buildiq square, and no documentation icon sits beside the title

@e2e include Compare the header row of the settings shell with pipelinq/PqBeheer.

### Requirement: Settings sections are cards in a grid

Under the board look the sections of `CnAdminSettingsShell` and
`CnSettingsPage` SHALL render as cards in a grid of
`repeat(auto-fit, minmax(420px, 1fr))` with a 20px gap, aligned to the start.
A card SHALL have background `--color-main-background`, a 1px `--color-border`
border, radius 12px, padding 22px 24px and 14px between its parts. Its title
SHALL be an h2 of 19px, weight 700, line height 1.3, with the description
under it at 14px, line height 1.45, in `--color-text-maxcontrast`, 4px apart.
Section actions (`#actions`) SHALL sit at the end of the title row, not
floated. A section with `wide: true` SHALL span the whole grid row.

#### Scenario: Two columns at 1440px

- **GIVEN** a settings page with four sections under the board look at 1440px with the navigation open
- **WHEN** it renders in a browser
- **THEN** the sections form two columns, each card has radius 12px and 22px top padding

@e2e include Assert the grid columns and card anatomy against pipelinq/PqBeheer and decidiq/DcBeheer.

### Requirement: A settings page saves in one declared place

A settings page SHALL accept `config.saveMode`: `"section"` or `"page"`.
With `"section"` each section that has fields SHALL end in a footer row,
separated by a 1px `--cn-board-hairline` rule, holding its own primary Save
button at the bottom right of the card (the end of the row), and the page SHALL render no page save bar. With
`"page"` the page header SHALL render one primary Save as its last button and
a "Changes" card SHALL list the changed fields of every section until they
are saved; no section SHALL render a save button. A personal settings page
that saves on change SHALL accept `config.autosave: true`, render no save
button at all, and end its description with "Changes are saved
automatically." Without `saveMode` and `autosave` the page SHALL render the
save bar under the last section, as before. A manifest that sets
`saveMode` and also gives a section its own save SHALL fail validation.

#### Scenario: One save per section

- **GIVEN** `saveMode: "section"` and three sections with fields
- **WHEN** the page renders
- **THEN** each card ends with a Save button at its bottom end and there is no page save bar

#### Scenario: One save for the page

- **GIVEN** `saveMode: "page"` and a change in two sections
- **WHEN** the page renders
- **THEN** the header's last button is Save and the Changes card names both changed fields

#### Scenario: Personal settings that save on change

- **GIVEN** `autosave: true` on a personal settings page
- **WHEN** the page renders
- **THEN** there is no save button and the description ends with "Changes are saved automatically."

@e2e include Render one settings manifest three times (section, page, autosave) and count the save buttons.

### Requirement: The version card takes the board facts and footer

Under the board look `CnVersionInfoCard` SHALL draw its facts as a
two-column list (`max-content 1fr`, gap 8px 16px, 14px, label in
`--color-text-maxcontrast`, value weight 600) and end in a footer row after a
1px `--cn-board-hairline` rule, holding the state ("Up to date" as a disabled
button on `--color-background-hover`, or the update button) and then the
re-import primary, 10px apart. The support lines SHALL follow the footer row.

#### Scenario: An installation that is up to date

- **GIVEN** a version card under the board look with name, version and configured version equal
- **WHEN** it renders
- **THEN** three facts are listed and the footer row reads "Up to date" then "Re-import configuration"

### Requirement: The admin shell can keep the open tab in the fragment

With `tabInFragment`, CnAdminSettingsShell SHALL read the open tab from the address fragment (`#<id>`) on mount,
SHALL write `#<id>` as a new history entry when the reader picks a tab (so Back returns to the tab open before it), and SHALL open the tab the fragment
names when the fragment changes. It SHALL NOT write `tabQueryKey` while `tabInFragment` is on. A fragment that
names no tab (an anchor on a tab, `?tab=<id>#section-x`) SHALL open the tab `tabQueryKey` names, else the remembered
tab, else the first. Without `tabInFragment` the query parameter behaviour is unchanged.

#### Scenario: The fragment names a tab

- **GIVEN** an address ending in `#delen` and a shell with `tabInFragment` and a tab `delen`
- **THEN** the `delen` tab is open

#### Scenario: A fragment that is an anchor opens the query's tab

- **GIVEN** an address `?tab=delen#section-kadaster` and a shell with `tabInFragment` and a tab `delen` holding `section-kadaster`
- **THEN** the `delen` tab is open and the fragment stays `#section-kadaster`

#### Scenario: Picking a tab writes the fragment

- **GIVEN** a shell with `tabInFragment`
- **WHEN** the reader picks the tab `sjablonen`
- **THEN** the address fragment is `#sjablonen` and the query string is unchanged

#### Scenario: Back returns to the previous tab

- **GIVEN** a shell with `tabInFragment` on its first tab
- **WHEN** the reader picks `sjablonen`, then `delen`, then goes Back
- **THEN** each pick added one history entry and the `sjablonen` tab is open again

#### Scenario: Back from the first pick returns to the landing tab

- **GIVEN** a shell with `tabInFragment` loaded on an address without a fragment, on its first tab
- **WHEN** the reader picks `delen`, then goes Back (the fragment becomes empty)
- **THEN** the first tab is open again and `tab-change` is emitted with its id

#### Scenario: The fragment changes

- **GIVEN** a mounted shell with `tabInFragment` on its first tab
- **WHEN** the fragment becomes `#delen` (Back, Forward or a link)
- **THEN** the `delen` tab opens and `tab-change` is emitted with `delen`

#### Scenario: A fragment that names no tab

- **GIVEN** a mounted shell with `tabInFragment`
- **WHEN** the fragment becomes `#elsewhere`
- **THEN** the open tab does not change

#### Scenario: Without tabInFragment

- **GIVEN** a shell without `tabInFragment` and an address ending in `#delen`
- **THEN** the first tab is open, and picking a tab writes `?tab=<id>`, as before
