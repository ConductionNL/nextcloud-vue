## ADDED Requirements

### Requirement: A saved view's columns show while it is applied

A self-fetching index page SHALL seed its visible-column set again from its declared columns when those change after it opened (a saved view's `overrides.columns` laid over the page, or the page's own columns back when the view is left), as long as the person has not changed the set in the Columns tab.

#### Scenario: a view declares a column the page does not show
- GIVEN an index page whose columns are title, caseType, status and assignedGroup
- AND a saved view whose `overrides.columns` are title, two columns on `properties` and status
- WHEN the view is applied
- THEN the table shows exactly the view's four columns, in its order
- AND caseType and assignedGroup are not appended

#### Scenario: leaving the view
- GIVEN the view's columns are shown
- WHEN the page's own columns come back
- THEN the visible-column set is the page's again

#### Scenario: the person chose columns
- GIVEN the person changed the visible columns in the Columns tab
- WHEN a view lays other columns over the page
- THEN the person's set stays
