# contacts Specification

## Purpose

TBD - created by archiving change board-contacts-in-card. Update Purpose after archive.

## Requirements

### Requirement: The contacts tab in a board card lines up with the card

In the board look, the contacts tab drawn inside a detail card SHALL take no padding of its own, and its button row SHALL
start at the card's text edge.

#### Scenario: Partijen card
- **GIVEN** the case's Partijen card in the board look
- **WHEN** it renders
- **THEN** "Contact koppelen" SHALL start at the same x as the card's subtitle

### Requirement: The contacts tab's empty state is translated

The empty state's lines SHALL have Dutch translations.

#### Scenario: Dutch reader, no contacts
- **WHEN** a Dutch reader opens a card with no linked contacts
- **THEN** it reads "Geen contacten gekoppeld" and "Koppel een contact uit je adresboek."

### Requirement: The contacts tab draws the board's rows in the board look

In the board look the contacts tab SHALL head each role group with the role name (no count), show no role badge on a
person, put the person's details on one muted line, show the validity period in short dates at the right of the row,
and offer unlinking in a "…" menu. The Nextcloud look SHALL keep its current rows.

#### Scenario: requester on a case
- **GIVEN** Sanne de Vries linked as requester from 3 Oct
- **WHEN** the Partijen card renders in the board look
- **THEN** her row reads her name, her details on one line, "Vanaf 3 okt" at the right, and a "…" menu
