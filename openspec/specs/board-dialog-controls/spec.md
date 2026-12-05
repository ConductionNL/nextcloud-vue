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
