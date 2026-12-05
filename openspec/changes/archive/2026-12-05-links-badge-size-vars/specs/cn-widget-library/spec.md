## ADDED Requirements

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
