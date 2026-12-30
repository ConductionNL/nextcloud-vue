# macros-widget Specification

## Purpose

TBD - created by archiving change macros-per-record. Update Purpose after archive.

## Requirements

### Requirement: A record can choose which macros it shows

A `macros` widget with `content.macrosFrom` SHALL show only the macro keys the list at that path (or the answer of
that endpoint) names, in the list's order; an endpoint that refuses SHALL offer none; unknown keys SHALL be skipped, and a record that names no list SHALL show no macros. Without `macrosFrom` it SHALL
show every macro the schema declares.

#### Scenario: Woo request and objection

- **GIVEN** the Woo case type lists `finish-woo-request` and `suspend-for-supplement`, and the objection case type lists none
- **THEN** a Woo case shows both macros and an objection shows none

### Requirement: A page can list and run the macros of its record

A `macros` widget SHALL list the declared actions of the record's schema that are macros with a bound flow, in
declaration order, each with a button that runs it through OpenRegister's declared-action endpoint. After a run it
SHALL ask the page to refresh; a refused run SHALL show the refusal and SHALL NOT be shown as the last run. The last run
SHALL come from the record's audit trail and SHALL be left out when the trail cannot be read.

#### Scenario: DqZaakAssistent

- **GIVEN** a case whose schema declares "Woo-verzoek afronden" and "Opschorten voor aanvulling" as macros
- **WHEN** the handler presses "Uitvoeren" beside "Opschorten voor aanvulling"
- **THEN** OpenRegister runs that macro as the handler and the page refreshes
- **AND** the card says it ran last

### Requirement: The macros widget stands in a titled card on a card surface

The detail widget host SHALL draw a `macros` widget on a card surface inside the titled card, with the widget's manifest title and subtitle, as it does for the other content-only widgets.

#### Scenario: macros in a tab stack
- **GIVEN** a tab stack of an activity table and a `macros` widget titled "Macros"
- **WHEN** the tab opens
- **THEN** the macros SHALL stand in a card titled "Macros"
