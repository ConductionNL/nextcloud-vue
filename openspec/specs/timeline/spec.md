# timeline Specification

## Purpose

TBD - created by archiving change board-history-chips-and-labels. Update Purpose after archive.

## Requirements

### Requirement: The history card's chips and composer labels sit as drawn in the board look

In the board look the history card's kind chips SHALL carry no margin of their own, and the composer's field labels SHALL sit on a 1.2 line.

#### Scenario: case history
- **THEN** the chips start 16px under the header and "Sjabloon" 12px under the composer's subtitle

### Requirement: The history composer and entries read as the board

In the board look, the note field SHALL be three lines high, the composer's add button SHALL be the board control height, the title-row buttons SHALL sit 12px apart, and an entry visible to the requester SHALL carry a 12px/600 teal pill.

#### Scenario: case history
- **THEN** the note field is 89.5px high and "Aan de tijdlijn toevoegen" is 40px

### Requirement: The board history card spaces its controls and footer as drawn

In the board look a history card SHALL put its visibility select 8px under the kind chips with no select margin, its first entry 12px under the controls, and its footer 16px under the last entry on one 20px line, the audit trail drawn as a 20px link.

#### Scenario: DqZaakHistorie

- **GIVEN** the case "Verlichting fietspad Lindelaan" on its Historie tab in the board look
- **THEN** the first entry starts 96px under the chips' top and the card is as tall as drawn, so "Notitie toevoegen" stands where the board draws it

### Requirement: The history checkboxes and entries read as the board

A timeline entry SHALL carry its message before its head in the markup, and each look SHALL keep its own visual order. In the board look, the history checkboxes SHALL be a plain box with 14px/400 text 8px after it.

#### Scenario: case history
- **THEN** "Ook wie de zaak las" is a 23px row, and a screen reader hears "Document beoordeeld …" before "Documenten · Lars de Koning · 6 okt"

### Requirement: The manage timeline's text reads as the board draws it

In the board look the manage timeline's subtitle and event count SHALL be 14px muted under any theme, the count line
SHALL stand under a hairline, and the note form SHALL label its template picker and its note above their fields.

#### Scenario: case history
- **WHEN** the Historie tab opens in the board look
- **THEN** "Wat er gebeurde, ..." is 14px muted, the count line has a hairline above it, and "Sjabloon" stands above its picker

### Requirement: The timeline's All chip reads the host's word

The timeline's "All" chip SHALL show the host app's translation of "All" when it has one, and the library's otherwise.

#### Scenario: DqZaakHistorie

- **GIVEN** dossiq, which translates "All" as "Alles"
- **THEN** the case history's first chip reads "Alles"

### Requirement: The manage timeline can point at the audit trail in the sidebar

With `auditTrailLink` set, the manage timeline SHALL draw a link button in its footer, beside the event count, worded
"Full audit trail in the sidebar" or the label given. Activating it SHALL open the object sidebar and ask for its
audit trail tab, `auditTrailTab` or else `auditTrail`, through the injected `objectSidebarState`. When no `objectSidebarState` is provided, or the key is
absent, the link SHALL NOT be drawn.

#### Scenario: DqZaakHistorie

- **GIVEN** a case page with an object sidebar and the history timeline with `auditTrailLink: true`
- **WHEN** the handler activates "Volledige audit trail in de zijbalk" under the history
- **THEN** the sidebar opens on the audit trail tab

#### Scenario: No sidebar on the page

- **GIVEN** the same timeline on a page without an object sidebar
- **THEN** no audit trail link is drawn
