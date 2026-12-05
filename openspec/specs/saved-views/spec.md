# saved-views Specification

## Purpose

TBD - created by archiving change applied-view-no-own-chip. Update Purpose after archive.

## Requirements

### Requirement: The applied view names itself, not its filters

While a saved view is applied, the Active line SHALL NOT show a chip for a filter value the view sets itself.

#### Scenario: Wacht op inwoner
- **GIVEN** the view "Wacht op inwoner" (waitingOnApplicant: true) is applied
- **THEN** the Active line SHALL show no "Wacht op inwoner: true" chip

### Requirement: The board look offers Save view once the view has changed

In the board look the toolbar's Save view SHALL show only when the view differs from the one opened: after the reader
changed it (filters, search, order, columns, quick filters, board narrowing or column field), or, with no saved view
open, while the address filters the list. It SHALL go away when a saved view is opened or the view is saved. The Nextcloud look SHALL keep the button.

#### Scenario: DqTeamwachtrij

- GIVEN the team queue as it opens
- THEN the toolbar holds the type chips, Filter and the view switch, and no Weergave opslaan

#### Scenario: DqZaken

- GIVEN the reader sets the team and status filters
- THEN Weergave opslaan shows
