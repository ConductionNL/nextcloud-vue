## ADDED Requirements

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
