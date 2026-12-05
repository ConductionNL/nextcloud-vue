# index-page (delta)

## ADDED Requirements

### Requirement: Quick filters can draw as underlined tabs

An index page MAY declare `quickFilterStyle: "tabs"`. Its quick filters MUST then draw as underlined tabs on a
hairline, the current tab marked by the primary colour and an indicator line, each count in a pill, as a tablist in
every look. Without `quickFilterStyle`, or with `"chips"`, the quick filters MUST draw as before. A saved view MAY
carry its own `quickFilterStyle`. Every colour and size of the tabs MUST be a CSS variable with a theme default.

#### Scenario: Inês sees her case list's states as tabs

- GIVEN the My cases view declares `quickFilterStyle: "tabs"` and the quick filters Open, Completed and All with counts
- WHEN Inês opens My cases
- THEN Open, Completed and All draw as tabs with their counts in pills, Open marked as the current tab
- AND a screen reader announces a tab list with Open selected

#### Scenario: Another app's chips are unchanged

- GIVEN a case list that declares quick filters and no `quickFilterStyle`
- WHEN a user opens it in the board look
- THEN the quick filters draw as pressed chips, as before

### Requirement: The selected row's rail can be restyled

The selected table row's rail MUST read its width from `--cn-table-row-selected-rail-width` (default 3px) and its
colour from `--cn-table-row-selected-rail-color` (default the primary colour).

#### Scenario: A token set draws a 2px rail

- GIVEN a token set sets `--cn-table-row-selected-rail-width: 2px`
- WHEN a row is selected
- THEN its rail is 2px wide; without the variable it stays 3px
