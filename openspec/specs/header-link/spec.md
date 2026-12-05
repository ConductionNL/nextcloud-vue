# header-link Specification

## Purpose

TBD - created by archiving change footer-view-all-not-a-header-link. Update Purpose after archive.

## Requirements

### Requirement: A footer view-all is not a header link

A widget definition whose content puts its view-all in the footer (`viewAllPlacement: "footer"`) SHALL declare no
header link through `viewAllRoute`; an explicit `headerLink` SHALL still be used.

#### Scenario: tasks tab
- **GIVEN** a tab whose tasks table has `viewAllRoute` and `viewAllPlacement: "footer"`
- **WHEN** the tab is open
- **THEN** the tab strip SHALL draw no view-all link, and the table SHALL draw it under its rows

### Requirement: A header link can open another tab of the page

A widget `headerLink` with `tab` SHALL draw as a `#<tab>` anchor, and the page's tab strip SHALL open the tab with that id
when the hash changes on an open page. An unknown tab id SHALL change nothing.

#### Scenario: DqZaaktype

- **GIVEN** the side Historie card with `headerLink: { label: "Alles bekijken", tab: "history" }`
- **WHEN** the user follows the link
- **THEN** the Historie tab opens on the same page
