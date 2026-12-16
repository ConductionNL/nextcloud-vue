# integrations/contacts Specification

## Purpose

TBD - created by archiving change board-contacts-row-menu. Update Purpose after archive.

## Requirements

### Requirement: A board party row ends in a menu

In the board look each contact row SHALL end in a "…" menu that holds Unlink, also when Unlink is the only action.

#### Scenario: Case parties
- GIVEN a case with linked parties, drawn in the board look
- THEN each party row ends in a "…" menu, as on DqZaakBetrokkenen
- AND the Nextcloud look keeps the inline unlink button
