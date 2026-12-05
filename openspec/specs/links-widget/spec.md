# links-widget Specification

## Purpose

TBD - created by archiving change links-widget-tile-justify. Update Purpose after archive.

## Requirements

### Requirement: A placement can align tile content and colour tile labels

A links widget with `linkLayout: 'tile'` SHALL align each tile's icon and label along the tile by
`--cn-links-widget-tile-justify` (default `center`) and colour the label with `--cn-links-widget-tile-label-color`
(default inherited).

#### Scenario: Content at the top

- **GIVEN** a tile placement with `--cn-links-widget-tile-justify: flex-start`
- **WHEN** the row is taller than the tile content
- **THEN** the icon sits at the tile's top padding

#### Scenario: Default unchanged

- **GIVEN** a tile placement without these variables
- **THEN** the icon and label are centred and the label keeps the link colour
