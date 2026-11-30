## ADDED Requirements

### Requirement: A navigate action to a page of the instance links to that page

A `navigate` action whose resolved target starts with `/index.php/` SHALL render as a link whose `href` is that target exactly, and SHALL NOT be resolved through the app's router. The link SHALL load the page in the same tab.

#### Scenario: A row action downloads the separators of a box
- **GIVEN** a row action `navigate` to `/index.php/apps/filinq/api/digitisation/projects/@objectId/separators?box=@row.box`
- **WHEN** the row for box 117 of project p1 renders it
- **THEN** its link SHALL be `/index.php/apps/filinq/api/digitisation/projects/p1/separators?box=117`
- **AND** it SHALL have no `target="_blank"`

@e2e exclude Asserted in tests/utils/actionLink.spec.js; checked live in filinq's paper-archive-digitisation e2e spec.
