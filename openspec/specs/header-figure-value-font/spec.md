# header-figure-value-font Specification

## Purpose

Synced from the archived change header-figure-value-font.

## Requirements

### Requirement: A header figure number can take its own font family and line-height

CnHeaderWidget SHALL read `--cn-header-figure-value-font-family` and `--cn-header-figure-value-line-height` for the
numbers of its figure tiles, and SHALL draw them as before when neither is set.

#### Scenario: A host sets the heading font
- **GIVEN** a header with figures inside an element that sets `--cn-header-figure-value-font-family: Ciutadella, Roboto` and `--cn-header-figure-value-line-height: 1.2`
- **WHEN** the header renders
- **THEN** each figure number is drawn in Ciutadella at line-height 1.2

#### Scenario: Nothing set
- **GIVEN** a header with figures and neither variable set
- **THEN** the numbers inherit their font family and keep line-height 1 (1.1 in the board look)
