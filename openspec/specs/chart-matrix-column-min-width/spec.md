# chart-matrix-column-min-width Specification

## Purpose

A matrix of many columns stays legible: its heads and cells keep a width they can be read at.

## Requirements

### Requirement: A matrix can keep its columns legible

With `matrixColumnMinWidth` a positive number, a `matrix` chart SHALL never draw a value column narrower than that many px,
and SHALL scroll sideways inside its card when the columns do not fit. Without it, or with a value that is not a positive
number, every value column SHALL take its share of the width (`minmax(0, 1fr)`), as before.

#### Scenario: Half a year of weeks

- **GIVEN** the dwell-time heatmap with 28 week columns and `matrixColumnMinWidth: 48`
- **WHEN** it is drawn in a card narrower than 28 columns of 48px beside its labels
- **THEN** every column is at least 48px wide and the matrix scrolls sideways

#### Scenario: A few columns keep sharing the width

- **GIVEN** a matrix of five phases without `matrixColumnMinWidth`
- **THEN** the five columns share the width beside the labels
