## ADDED Requirements

### Requirement: A progress-list widget draws one progress bar per endpoint row

A `progress-list` widget SHALL read its `endpointSource` and draw one progress bar item per row of the array answer. `labelField`, `countField` and `totalField` SHALL be dot-paths into the row, and a `label` template SHALL fill `{field}` tokens from the row. Widgets that share an `endpointSource` SHALL send one request. A failed or empty answer SHALL show the shared error or empty state.

#### Scenario: Each row is one bar
- GIVEN a `progress-list` widget with an `endpointSource` whose answer is an array
- WHEN the page loads
- THEN each row is one progress bar item, with its label, count and total read from the row by the configured dot-paths
@e2e exclude covered by tests/components/CnProgressListWidget.spec.js (draws one item per row, fills label tokens)

#### Scenario: The endpoint is read once
- GIVEN the widget shares its `endpointSource` with sibling widgets
- WHEN the page loads
- THEN one request is sent
@e2e exclude covered by tests/components/CnProgressListWidget.spec.js (sends one request for the endpoint)

#### Scenario: An empty answer shows the empty state
- GIVEN the endpoint answers an empty array
- WHEN the page loads
- THEN the widget shows its empty text and draws no bars
@e2e exclude covered by tests/components/CnProgressListWidget.spec.js (shows the empty text)
