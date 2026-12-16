# board-retention-card Specification

## Purpose

TBD - created by archiving change board-retention-card. Update Purpose after archive.

## Requirements

### Requirement: The archiving card is drawn as the board draws it

In the board look the retention widget's title SHALL be 17px, its subtitle 14px muted, and each fact a 13px muted label
over a 15px value at weight 500 above a hairline.

#### Scenario: DqZaakArchivering

- **GIVEN** a case's Archivering tab in the board look
- **THEN** "Archivering" is 17px and "Waardering / Vernietigen" reads 13px over 15px/500 with a hairline under it

### Requirement: An open record's archiving note keeps the card's rhythm

In the board look the archiving card of a record that is not closed SHALL draw its note 10px under the facts at 13px on 1.5, and each section's rows 10px under the section title.

#### Scenario: An open Woo request
- GIVEN case 2026-0110, still open, in the board look
- THEN the note is 59 tall and the card 476, as on DqZaakArchivering
