# board-dialog-controls Specification

## Purpose

A board dialog's checkbox choice card has the board's corners and label line.

## Requirements

### Requirement: A board dialog's checkbox choice card has 8px corners and an 18px label line

In a board dialog, a CnAssignDialog toggle card SHALL have 8px corners and its label SHALL sit on an 18px line.

#### Scenario: DqOverdragen

- **WHEN** a handler opens Zaak aan een ander team geven
- **THEN** the "Verzoeker informeren" card has 8px corners and its label starts 13px from the card's top

### Requirement: A board dialog's checkbox choice card is tight

In a board dialog, a CnAssignDialog toggle card SHALL take 10px 14px padding, a checkbox row of at least 24px with no
block padding, and a note at line height 1.2.

#### Scenario: DqOverdragen

- **WHEN** a handler opens Zaak aan een ander team geven
- **THEN** the "Verzoeker informeren" card is about 79px high with its two-line note

### Requirement: A board dialog's body is inset 24px at both edges

A board dialog's body SHALL be inset 24px at its start and its end edge, whatever order NcDialog's own styles load in.

#### Scenario: DqInstellen

- **WHEN** an administrator opens the setup wizard in the board look
- **THEN** the wizard content is 672px wide in the 720px dialog

### Requirement: A board dialog draws its controls as the boards do

In the board look a dialog's footer buttons SHALL be 16px in at both sides (18px with an icon) with 14px text; the
close button SHALL be a 36px circle; the subtitle SHALL be 14px in the muted text colour, also under a theme that sets
paragraphs with `!important`; the eyebrow SHALL use a text colour; a field SHALL have a 1px border and a plain input
SHALL be 40px tall; a single select SHALL keep its buttons inside its border. A two-column CnFormDialog SHALL default
to the 720px width. CnActionDialog's reason and CnAssignDialog's note SHALL take a `rows` height.

#### Scenario: DqOverdragen

- **GIVEN** the hand-over dialog in the board look
- **THEN** "Annuleren" is 16px in at 14px, "Overdragen" 18px in with its icon, the close button a 36px circle and the reason field three lines with a 1px border

#### Scenario: DqNieuweZaak

- **GIVEN** the two-column new case dialog in the board look
- **THEN** the dialog is 720px wide and each select's clear and open buttons sit inside its border

### Requirement: A board dialog's body starts 22px under its header

A board dialog SHALL leave 22px between the bottom of its header (title or subtitle) and the first block of its body.

#### Scenario: DqBerichtVersturen

- **WHEN** a handler opens Bericht naar de Berichtenbox
- **THEN** the BSN label starts 22px under the subtitle's last line

### Requirement: A board dialog's raised label starts the field and its control sits 23px under it

In a board dialog, a field with a raised label SHALL start its label where the field starts and its control 23px below
that.

#### Scenario: DqOverdragen

- **WHEN** a handler opens Zaak aan een ander team geven
- **THEN** "Nieuw team" starts its field and the select's box starts 23px under it

### Requirement: A board form dialog's select lines up with its text fields

In a board dialog, a select in a form field with the label outside it SHALL start as far under its label, and end as far
above its help line, as a text field does.

#### Scenario: DqNieuweZaak

- **WHEN** a handler opens Nieuwe zaak
- **THEN** the Zaaktype select's control starts level with the Titel field beside it
