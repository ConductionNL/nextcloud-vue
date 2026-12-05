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

### Requirement: A text-card links widget takes its line height and label colour from CSS variables
CnLinksWidget's `text-card` layout MUST read the line height of its label and description from
`--cn-links-widget-text-card-line-height` and its label colour from `--cn-links-widget-text-card-label-color`, both
inheriting when unset.

#### Scenario: A placement asks for compact cards with dark titles
- GIVEN a links widget with `linkLayout: text-card` whose placement sets the line height to `normal` and the label colour
  to `var(--color-main-text)`
- WHEN it renders on a theme that colours every link
- THEN each label is drawn in the main text colour at the normal line height

#### Scenario: A placement sets neither
- GIVEN a links widget with `linkLayout: text-card` and no such variables
- THEN the label keeps the link colour and the inherited line height, as before
