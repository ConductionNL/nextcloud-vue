# page-header Specification

## Purpose

A list, dashboard or settings page says where it sits, the way a detail page does.

## Requirements

### Requirement: A list, dashboard or settings page can show a breadcrumb and a meta note

CnPageHeader SHALL draw, under the title, the declared crumbs followed by the title as the current crumb, then a middle
dot and the meta note, in the detail header's breadcrumb row markup. CnIndexPage, CnDashboardPage and CnSettingsPage
SHALL take `breadcrumb` and `headerMeta` from their config and draw them so. On an index page `{total}` and `{shown}` in
the meta SHALL be the list's counts. Without a breadcrumb and a meta the header SHALL be unchanged.

#### Scenario: A settings page with a breadcrumb and a note

- **GIVEN** a settings page titled "Zaaktypen" with `breadcrumb: { label: "Instellingen", route: "Settings" }` and
  `headerMeta: "Geldt voor de hele organisatie"`
- **THEN** under the title reads "Instellingen / Zaaktypen · Geldt voor de hele organisatie"
- **AND** "Instellingen" links to the Settings route

#### Scenario: An index page counts in its note

- **GIVEN** an index page with 12 objects in total and `headerMeta: "{total} lopend"`
- **THEN** the note reads "12 lopend"

#### Scenario: Nothing declared

- **GIVEN** a page without `breadcrumb` and `headerMeta`
- **THEN** its header is unchanged

### Requirement: A dashboard widget card can carry a line under its title

A dashboard widget definition's `subtitle` SHALL be drawn as a muted line under the card's title, through the host
translate function. CnWidgetWrapper SHALL take it as its `subtitle` prop. Without it the card is unchanged.

#### Scenario: A chart card with a subtitle

- **GIVEN** a widget titled "Op tijd beslist per zaaktype" with `subtitle: "Dit kwartaal, beslist binnen de termijn"`
- **THEN** the card shows the subtitle under the title

### Requirement: A dashboard can show its period on the description line

With `dateRange.control: "segmented"` and `dateRange.placement: "description"`, CnDashboardPage SHALL draw the segmented
period group at the end of the description line, after a middle dot, instead of in a row of its own. A date range with
a custom preset SHALL keep its row of its own. Without `placement` nothing changes.

#### Scenario: Week 41 · alle teams · the period

- **GIVEN** a dashboard with the description "Week 41 · alle teams" and a segmented date range placed on the description
- **THEN** the description line reads "Week 41 · alle teams ·" followed by the period group
- **AND** no separate period row is drawn

### Requirement: A page header can carry a line over its title

CnPageHeader SHALL draw a non-empty `eyebrow` as a line before the `<h1>`, through the host translate function. Without
an eyebrow, or in the visually-hidden mode, it SHALL draw none. CnIndexPage SHALL take `eyebrow` from its config and
pass it to its header.

#### Scenario: The case list says its app and team

- **GIVEN** an index page titled "Mijn zaken" with `eyebrow: "Dossiq · Dienstverlening"`
- **THEN** the line "Dossiq · Dienstverlening" is drawn over the title

#### Scenario: Nothing declared

- **GIVEN** a page without `eyebrow`
- **THEN** its header is unchanged

### Requirement: The eyebrow can name a value an endpoint answers

CnIndexPage SHALL fill `{source}` in its eyebrow with the value `headerMetaSource` answers. A part of the eyebrow in
`[...]` that holds `{source}` SHALL be left out while that value is unknown, and a bare `{source}` without a value SHALL
be dropped together with the separator before it. An eyebrow without the token SHALL be passed on unchanged.

#### Scenario: The eyebrow names the reader's team

- GIVEN an index page whose `config.eyebrow` is "Dossiq · {source}" and whose `headerMetaSource` answers the reader's
  team name
- WHEN Noor, member of Dienstverlening, opens the page
- THEN the eyebrow reads "Dossiq · Dienstverlening"

#### Scenario: The eyebrow waits for an unknown team

- GIVEN the same page with `config.eyebrow` "Dossiq[ · {source}]"
- WHEN the endpoint has not answered or failed
- THEN the eyebrow reads "Dossiq"
