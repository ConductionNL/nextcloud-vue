## ADDED Requirements

### Requirement: A condition that only counts shares the page's counts

A `visibleWhen` `source` condition that reads only the total of its list, for a caller that does not show the row, SHALL take its count from the page's shared counts (a count of the same list already on its way, or the counts batch of the same task) and SHALL read its list itself only when no shared count answers. While a `source` condition's own list read runs, a count of the same list SHALL take that read's total instead of sending a request of its own.

#### Scenario: the banner and the KPI tile count the same list
- **GIVEN** a dashboard with a KPI tile counting `portalAccessRequest` with `state: pending` and a banner whose `visibleWhen.source` counts the same list and whose texts do not name the subject
- **WHEN** the page loads
- **THEN** the pending count SHALL be asked once
- **AND** the banner SHALL show when that count is above 0

#### Scenario: a banner that names its subject
- **GIVEN** a banner titled `{subject.displayName} wacht`
- **WHEN** its condition is read
- **THEN** the condition SHALL read the first row of its list
- **AND** a count of the same list asked while that read runs SHALL take its total

#### Scenario: a filter testing for no value
- **GIVEN** a `source` filter with a field set to `null`
- **WHEN** the condition is read
- **THEN** it SHALL read its own list, not the counts batch
