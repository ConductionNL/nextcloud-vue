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

### Requirement: The timeline stands in a card on a card surface

The `timeline` widget SHALL be registered as owning its title and asking for `chrome: "card"`, so the detail widget host
draws it in an untitled card in a tab stack or the side column, and bare in a body grid cell or bare chrome.

#### Scenario: case history in a tab stack
- **GIVEN** a tab stack holding a manage timeline and its note form card
- **WHEN** the tab opens
- **THEN** each SHALL stand in a card without a second title row

### Requirement: The note form card titles itself

In `composer: "only"` the manage timeline SHALL draw a title row with `content.title` (default "Add note") and
`content.subtitle` (default "Goes on the timeline above, internal unless you make it visible") above the form, when the
reader may manage the timeline.

#### Scenario: note form card with a configured title
- **GIVEN** `composer: "only"` and `content.title` "Add a note to the case"
- **WHEN** the reader may manage the timeline
- **THEN** the card SHALL show "Add a note to the case" as its title

### Requirement: The note form can be its own card

A manage timeline with `composer: "only"` SHALL draw the note form and nothing
else. A manage timeline with `composer: "separate"` SHALL draw no form, and
its "Add note" SHALL ask the form of the same object to take focus. A note
saved from a form card SHALL make the list of the same object read again.

#### Scenario: DqZaakHistorie
- GIVEN a case history tab stacking the list (`composer: "separate"`) and the form (`composer: "only"`)
- WHEN the handler writes a note in the "Notitie toevoegen" card and saves it
- THEN the note is posted once to the case's timeline
- AND the "Historie van de zaak" list reads the timeline again

### Requirement: A failed timeline read can be tried again

A manage timeline whose read fails SHALL say so and SHALL offer Try again, which SHALL read the timeline again. With `errorTitle` or `errorText` set it SHALL use those words instead of the library's sentence. A failed save SHALL NOT offer Try again.

#### Scenario: DqZaakHistorie
- GIVEN a case history whose read fails
- WHEN the handler presses Try again and OpenRegister answers
- THEN the failure is gone and the history shows

### Requirement: The history can show who read the record

A manage timeline with `readsToggle` SHALL draw a footer switch, off by
default, only when the object's audit trail answers `readEventsVisible: true`
for the reader. While it is off the count SHALL say the list holds changes only and
no audit trail SHALL be read. Switched on, the timeline SHALL read the
object's audit trail for `read` events and show each as an entry with its
reader and moment, newest first among the others, without entry actions. A
trail read that fails SHALL leave the reads out and SHALL NOT show the history
as failed.

#### Scenario: Ook wie de zaak las
- GIVEN the case history with `readsToggle` and Fatma Kaya's read on 6 Oct
- WHEN the reader switches "Ook wie de zaak las" on
- THEN the list shows "Ingezien · Fatma Kaya · 6 okt, Heeft het geopend" among the changes

### Requirement: The visibility filter can go without a visible label

With `visibilityLabel: false` the manage timeline's visibility filter SHALL
draw no visible label and SHALL keep "Visibility" as its accessible name.
Without the key it SHALL show the "Visibility" label as before.

#### Scenario: No visible label, same accessible name

- **GIVEN** a manage timeline with `visibilityLabel: false`
- **THEN** the visibility filter draws no visible label
- **AND** its accessible name is "Visibility"

#### Scenario: Without the key the label shows

- **GIVEN** a manage timeline without `visibilityLabel`
- **THEN** the visibility filter shows the label "Visibility"
