# board-settings-card-controls Specification

## Purpose

An admin settings card's form controls have the size the boards draw.

## Requirements

### Requirement: A board settings card's fields and save buttons are 40px

In the board look a text field in a `.settings-section` SHALL be `--cn-field-height` tall with its wrapper that height
plus twice the focus ring, and the buttons in `.cn-settings-section__save` and in the board version card's footer row
SHALL be `--cn-field-height` tall with 14px text. The title of a settings card holding a compact version card SHALL be
17px, or the size the shell's `versionTitleSize` names (change board-version-title-size).

#### Scenario: General tab

- **GIVEN** dossiq's admin General tab in the board look
- **THEN** "Naam van de organisatie" is a 40px field, "Opslaan" and "Configuratie opnieuw importeren" are 40px buttons
  with 14px labels, and "Versie-informatie" is 17px, as on board DqInstellingenAlgemeen

<!-- synced from board-version-title-size (archived 2026-12-05) -->

### Requirement: The version card title follows its board

In the board look the title of a settings card holding a compact version card SHALL be `--cn-board-version-title-size`, 17px when unset. CnAdminSettingsShell's `versionTitleSize` (px) SHALL set that variable on the shell.

#### Scenario: Dossiq
- GIVEN dossiq's General tab, which passes no size
- THEN "Versie-informatie" is 17px, as on DqInstellingenAlgemeen

#### Scenario: Pipelinq
- GIVEN pipelinq's admin page passing `versionTitleSize: 19`
- THEN its version card title is 19px, as on PqBeheer
