# actions Specification

## Purpose

TBD - created by archiving change api-call-patch. Update Purpose after archive.

## Requirements

### Requirement: An api-call can change only some fields

An `api-call` action with `method: "PATCH"` SHALL send its resolved payload
with the PATCH verb to its url, with the same success, error and refresh
handling as a POST.

#### Scenario: withdrawing a consent
- GIVEN an api-call `{ method: "PATCH", url: "/apps/openregister/api/objects/dossiq/toestemming/c1", payload: { withdrawn: true } }`
- WHEN it is dispatched
- THEN a PATCH with `{ withdrawn: true }` goes to that url and the page refreshes

### Requirement: A navigate action to a page of the instance links to that page

A `navigate` action whose resolved target starts with `/index.php/` SHALL render as a link whose `href` is that target exactly, and SHALL NOT be resolved through the app's router. The link SHALL load the page in the same tab.

#### Scenario: A row action downloads the separators of a box
- **GIVEN** a row action `navigate` to `/index.php/apps/filinq/api/digitisation/projects/@objectId/separators?box=@row.box`
- **WHEN** the row for box 117 of project p1 renders it
- **THEN** its link SHALL be `/index.php/apps/filinq/api/digitisation/projects/p1/separators?box=117`
- **AND** it SHALL have no `target="_blank"`

@e2e exclude Asserted in tests/utils/actionLink.spec.js; checked live in filinq's paper-archive-digitisation e2e spec.
