# board-modal-backdrop Specification

## Purpose

Every dialog in a board-look app dims the page the same way.

## Requirements

### Requirement: Every modal in a board app dims the page as the boards do

While the page holds the board look and no Nextcloud-look page, every modal backdrop SHALL be the text colour at 45%,
whether the dialog was opened through CnDialog or as an app's own NcDialog or NcModal.

#### Scenario: DqInstellen

- **GIVEN** the "Voorbeeldgegevens" dialog of a board-look app, opened as an NcDialog
- **THEN** the page behind it reads rgb(146, 148, 149) on the #f5f6f8 ground, not rgb(122, 123, 124)

### Requirement: A dark theme shades and warns on dark grounds

In a dark Nextcloud theme (`data-themes` naming dark, `data-theme-dark`, or the default theme under a dark system preference) a warning drawn on the library's fixed light warning ground SHALL take a ground tinted from the theme's own warning colour (20% into the main background), so the theme's warning text stays readable (dossiq#5356). The light theme SHALL keep the #fff4de ground. An app's `--color-warning-light` SHALL win in both. The board dialog's, the actions menu's and the search select dropdown's shadows SHALL be built from `--cn-backdrop-ink` (the text colour in a light theme, black in a dark one), so they are dark in a dark theme rather than a white glow (dossiq#5307). Where `--cn-backdrop-ink` is not defined, such as a bundle that carries only part of the stylesheet, these shadows SHALL be black.

#### Scenario: New case in the dark theme

- **GIVEN** Nextcloud in the dark theme and a board-look app
- **WHEN** the reader opens New case
- **THEN** the dialog's shadow SHALL be dark, not a white glow
