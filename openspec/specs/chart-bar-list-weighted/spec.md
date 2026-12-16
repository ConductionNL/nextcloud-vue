# chart-bar-list-weighted Specification

## Purpose

TBD - created by archiving change chart-bar-list-weighted. Update Purpose after archive.

## Requirements

### Requirement: A bar list can draw a weighted second bar

A `bar-list` chart with `barListWeighted` MUST draw, in every row whose key has
a factor, a second bar over the first on the same scale, as long as the row's
value times the factor, and MUST write the weighted value after the row's
value. A row without a factor MUST draw as before. Without `barListWeighted`
the bar list MUST draw exactly as before.

#### Scenario: Pipeline per stage weighted by win chance

- **GIVEN** a bar list with rows Lead 10000 and Offerte 20000, and `barListWeighted.factors` `{ "Lead": 10, "Offerte": 50 }`
- **WHEN** it is drawn
- **THEN** the Lead row has a weighted bar of 1000 and the Offerte row one of 10000, on the scale of 20000

#### Scenario: Factors read from a list in the endpoint answer

- **GIVEN** `barListWeighted.factorsPath` `pipeline.stages` and an answer whose `pipeline.stages` is `[{ "name": "Lead", "probability": 10 }]`
- **WHEN** it is drawn
- **THEN** the Lead row has a weighted bar of a tenth of its value, and the other rows none

#### Scenario: No weighted bar declared

- **GIVEN** a bar list without `barListWeighted`
- **WHEN** it is drawn
- **THEN** no row has a weighted bar
