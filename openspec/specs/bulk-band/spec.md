# bulk-band Specification

## Purpose

The bulk band draws the icons its actions declare.

## Requirements

### Requirement: A bulk action's icon draws in the band

A bulk action with `icon` SHALL draw that icon before its label in the bulk band; one without SHALL draw its label only.

#### Scenario: DqZaken

- **GIVEN** the case list's bulk band with "Opschorten" declaring `PauseCircleOutline`
- **THEN** the button shows the pause icon before "Opschorten"

### Requirement: Copy and Delete selected draw their icon in the band

In the board look the bulk band's built-in Copy selected and Delete selected SHALL draw their icon before the label, and
Delete selected SHALL read in the error tag ink.

#### Scenario: PqTicketsSelectie

- **GIVEN** a ticket list in the board look with rows selected
- **THEN** "Selectie kopiëren" draws a copy icon before its label
- **AND** "Selectie verwijderen" draws a bin icon and reads in the error ink
