# saved-views-ui (delta)

## ADDED Requirements

### Requirement: A saved view can bring the values its count line names

A saved view's `overrides` MAY carry `countValues`. While the view is applied the page MUST use them in place of the
page's own `countValues`; a view without them MUST leave the page's values in force.

#### Scenario: The view's line fills

- GIVEN a view with `countText` "{open} open cases." and `countValues.open` counting the open cases
- WHEN the reader applies it
- THEN the count line reads the number of open cases

#### Scenario: A view without values keeps the page's

- GIVEN a page with `countValues` and a view that sets only `countText`
- THEN the page's `countValues` stay in force
