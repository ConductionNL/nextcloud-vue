# cn-widget-library Specification

## Purpose

TBD - created by archiving change links-text-card-description-line-height. Update Purpose after archive.

## Requirements

### Requirement: A text-card links widget takes its description line height from a CSS variable
CnLinksWidget's `text-card` layout MUST read the line height of a link's description from
`--cn-links-widget-text-card-description-line-height`, 1.4 when unset.

#### Scenario: A placement asks for descriptions at the normal line height
- GIVEN a links widget with `linkLayout: text-card` whose placement sets the variable to `normal`
- WHEN a description wraps to two lines
- THEN each line is drawn at the normal line height of its 13px font

#### Scenario: A placement does not set it
- GIVEN a links widget with `linkLayout: text-card` and no such variable
- THEN the description keeps its 1.4 line height, as before
