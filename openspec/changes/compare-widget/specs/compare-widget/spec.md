## ADDED Requirements

### Requirement: A compare widget shows two records side by side
The `compare` widget SHALL show the declared fields in two columns, one per side, and SHALL mark every field whose values differ.

#### Scenario: Differing values are marked
- **GIVEN** a compare widget whose `left` and `right` come from route params
- **WHEN** it renders
- **THEN** the declared fields show in two columns and differing values are marked

#### Scenario: Picking reloads a side
- **GIVEN** a compare widget with `pick: true`
- **WHEN** the user picks another record for one side
- **THEN** that side reloads

#### Scenario: Nested values differ per item
- **GIVEN** nested values (lists, objects) that differ
- **WHEN** the widget renders
- **THEN** the difference is shown per item, not as one changed blob
