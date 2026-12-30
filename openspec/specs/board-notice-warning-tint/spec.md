# board-notice-warning-tint Specification

## Purpose

TBD - created by archiving change board-notice-warning-tint. Update Purpose after archive.

## Requirements

### Requirement: The board notice sits on the warning tint

The board notice SHALL take the theme's warning tint `--nl-color-orange-light` as its ground, and when the theme sets
none the theme ground `--cn-warning-ground`: #fff4de in a light theme, the dark warning ground in a dark theme
(board-modal-backdrop, dossiq#5356).

#### Scenario: Advies gevraagd

- **GIVEN** a Dq case under the Zuiddrecht set
- **THEN** the "Advies gevraagd" notice is #FFF4DE, as the boards draw it

#### Scenario: Dark theme

- **GIVEN** the same notice with Nextcloud in a dark theme and no `--nl-color-orange-light`
- **THEN** its ground is the dark warning ground, so the theme's light warning text stays readable

### Requirement: A record list's warning notice sits on the warning tint

Under the board look a record list's warning notice SHALL take `--nl-color-orange-light` as its ground, and when the
theme sets none the theme ground `--cn-warning-ground` (#fff4de light, dark in a dark theme).

#### Scenario: Controle on a case type

- **GIVEN** DqZaaktypeOverzicht's "Controle" card with a warning
- **THEN** the notice is #FFF4DE, not rgba(255, 196, 0, 0.12)
