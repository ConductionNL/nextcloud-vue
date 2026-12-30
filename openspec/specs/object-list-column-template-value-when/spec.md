# object-list-column-template-value-when Specification

## Purpose

TBD - created by archiving change object-list-column-template-value-when. Update Purpose after archive.

## Requirements

### Requirement: An object-list column keeps its template and value rules
CnObjectListWidget SHALL pass a configured column's `template` and `valueWhen` to the table unchanged.

#### Scenario: A column with a template
- GIVEN an object-list column `{ key: 'title', template: '{caseType.title}, {initiatorDisplayName}' }`
- WHEN the widget resolves its columns
- THEN the resolved column carries that template

#### Scenario: A column with value rules
- GIVEN an object-list column with `valueWhen: [{ when, value }]`
- WHEN the widget resolves its columns
- THEN the resolved column carries those rules

#### Scenario: A plain column is unchanged
- GIVEN an object-list column with neither key
- WHEN the widget resolves its columns
- THEN the resolved column has no template and no value rules
