# look-board Specification

## Purpose

TBD - created by archiving change board-open-actions-header-hover. Update Purpose after archive.

## Requirements

### Requirement: An open header Actions trigger stays white under the pointer

In the board look an index or detail page header Actions trigger whose menu is open SHALL keep the main background,
also while the pointer is over it.

#### Scenario: DqZaaktypen

- **WHEN** Acties is opened with the pointer
- **THEN** its background stays white

### Requirement: An open Actions trigger stays on the main ground

In the board look a secondary Actions menu trigger SHALL keep the main background while its menu is open, also under
the pointer.

#### Scenario: Opening Acties on the case types list

- **WHEN** the administrator clicks "Acties"
- **THEN** the menu opens under a white "Acties" button
