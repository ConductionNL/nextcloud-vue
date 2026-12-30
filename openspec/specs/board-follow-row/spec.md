# board-follow-row Specification

## Purpose

The Follow control on a board detail page sits where the boards draw it.

## Requirements

### Requirement: The board follow control sits under the breadcrumb

In the board look the detail page SHALL draw the Follow control on a row of its own under the breadcrumb row, not on
the title row. It SHALL keep the follower count and follower management. Without the board look it SHALL stay beside
the title.

#### Scenario: DqZaak "Volgen"

- **GIVEN** a case detail page in the board look on a record that can be followed
- **THEN** "Volgen" and its count are on the row under the breadcrumb, and the title row holds only the title and the actions

#### Scenario: Plain Nextcloud

- **GIVEN** a detail page without the board look
- **THEN** the Follow control stays beside the title

### Requirement: The follow row can say who else is looking

A detail page with `followRow.presence: true` SHALL subscribe to the record's presence and, in the board look's follow
row, SHALL draw the initials of the others who have the record open and one sentence naming the first by display name
and counting the rest, before the Follow control; it SHALL draw nothing while nobody else is there. With
`followRow.count: false` the Follow control SHALL show no follower count. Without `followRow` the page SHALL not
subscribe to presence for the row.

#### Scenario: DqZaak

- **GIVEN** Anouk Bakker has the case open
- **WHEN** Pieter opens it
- **THEN** the follow row reads "AB Anouk Bakker kijkt nu ook naar deze zaak · Volgen" and shows no follower count
