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

### Requirement: A widget header link can carry lead text
CnWidgetWrapper MUST draw `headerLink.lead`, when it is a non-blank text, as plain text right before a header link in
the header's actions group, and MUST draw nothing extra without it.

#### Scenario: Team strip with its lead
- GIVEN a widget with headerLink `{ label: "weekstart om 09:30 in kamer 3.08", href, lead: "Ruud Hofstede is teamleider · " }`
- WHEN its header renders
- THEN "Ruud Hofstede is teamleider ·" is drawn as text right before the link

#### Scenario: No lead
- GIVEN a widget with a header link and no lead
- THEN the header shows only the link, as before

### Requirement: The links widget badge size is configurable

The text-card badge of CnLinksWidget SHALL take its padding, corner radius and line height from the CSS variables
`--cn-links-widget-badge-padding`, `--cn-links-widget-badge-radius` and `--cn-links-widget-badge-line-height`, and
SHALL render as before when they are unset.

#### Scenario: Board pill

- **GIVEN** a text-card links widget whose host sets padding `0 8px`, radius `9px` and line height `18px`
- **WHEN** a link with a badge renders
- **THEN** the badge is 18px tall with a 9px radius

#### Scenario: Default unchanged

- **GIVEN** no badge variables set
- **WHEN** a link with a badge renders
- **THEN** the badge has `2px 8px` padding and a 10px radius

### Requirement: The links widget can draw plain text cards

CnLinksWidget with `content.linkLayout` `text-card` SHALL draw each link as a card without icon, with its label, its
description under the label when set, a pill with `link.badge` when set, and a chevron. Any other layout SHALL render as
before.

#### Scenario: Text card with badge

- **GIVEN** a links widget with `linkLayout` `text-card` and a link "UBO-opgave 2.3" with description "geldt vanaf 1
  december" and badge "nieuw"
- **WHEN** it renders
- **THEN** the card shows no icon, the label over the description, a "nieuw" pill and a chevron

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`, without chevron

### Requirement: The links widget can draw tiles

CnLinksWidget with `content.linkLayout` `tile` SHALL draw each link as a card with its icon centred over its label. Any
other layout SHALL render as before.

#### Scenario: Tile with icon over label

- **GIVEN** a links widget with `linkLayout` `tile` and a link "Nieuwe zaak" with an icon
- **WHEN** it renders
- **THEN** the link is a tile card that shows the icon and, under it, the label "Nieuwe zaak"

#### Scenario: Default unchanged

- **GIVEN** a links widget without `linkLayout`
- **WHEN** it renders
- **THEN** the links render as `card`

### Requirement: A single-row card can give the free space to its actions
CnWidgetWrapper MUST, in a `singleRow` card, set the title group's flex-grow from `--cn-widget-single-row-title-grow`
with a default of `1`, so that a value of `0` puts the body right after the title group and leaves the free space to
the actions at the end.

#### Scenario: Team strip with the initials after the presence line
- GIVEN a single-row widget whose placement sets `--cn-widget-single-row-title-grow: 0`
- WHEN it renders
- THEN the title group does not grow, the body follows it and the header link sits at the far end

#### Scenario: Default
- GIVEN a single-row widget that does not set the hook
- THEN the title group grows as before

### Requirement: A widget card can lay out as one row
CnWidgetWrapper MUST, when `singleRow` is true, lay out the header's left group, the body and the header's actions as
items of one row (actions at the end), and MUST keep the stacked header-over-body layout when it is false or unset.

#### Scenario: Team strip in one row
- GIVEN a widget with title "Team registratie Utrecht", a header link and `singleRow: true`
- WHEN it renders
- THEN the card carries the single-row modifier and the title, the body and the link sit in one row, the link last

#### Scenario: Default
- GIVEN a widget without `singleRow`
- THEN the card carries no single-row modifier and its header sits above its body, as before
