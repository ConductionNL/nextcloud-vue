# chart-reference-values-per-category Specification

## Purpose

TBD - created by archiving change chart-reference-values-per-category. Update Purpose after archive.

## Requirements

### Requirement: A reference line can differ per category

A `referenceLines` entry with `values` or `valuesPath` MUST draw, on a vertical
bar, line or area chart, a short line at each category's value, and MUST NOT
draw one for a category without a value. A `referenceLines` entry with only
`value` or `valuePath` MUST draw as before.

#### Scenario: A monthly target over stacked bars

- **GIVEN** a bar chart with categories Oct, Nov and Dec and a reference line with `values` [60, 70, 80] and label "Target {value}"
- **WHEN** it is drawn
- **THEN** a short line sits at 60 on Oct, 70 on Nov and 80 on Dec, and the label "Target 80" on Dec

#### Scenario: Targets from the endpoint answer

- **GIVEN** a reference line with `valuesPath` `targets` and an answer whose `targets` is `{ "Oct": 60, "Dec": 80 }`
- **WHEN** it is drawn
- **THEN** a short line sits on Oct and Dec, and none on Nov
