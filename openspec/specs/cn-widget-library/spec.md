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

### Requirement: A people widget's presence line can be worded by its placement
CnPeopleWidget MUST word its presence line with `content.presenceSummaryText` when that is a non-blank text, replacing
`{present}` and `{total}`, both over the list and in the header note; otherwise it MUST keep "{present} of {total}
present".

#### Scenario: A team strip with its own wording
- GIVEN a people widget with presenceSummary true and presenceSummaryText "{total} collega's, {present} aanwezig"
- WHEN 9 of 11 listed colleagues are present
- THEN the presence line reads "11 collega's, 9 aanwezig"

#### Scenario: No wording given
- GIVEN a people widget with presenceSummary true and no presenceSummaryText
- THEN the presence line reads "9 of 11 present", as before
