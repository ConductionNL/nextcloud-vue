## ADDED Requirements

### Requirement: The files card can list the files of related records

`CnFilesCard` SHALL accept a `related` prop `{ schema, ids }`. When `ids` names one or more records, the card SHALL list, after the object's own files, the files stored on each of those records of `schema` in the same register, each file once. Opening a related file SHALL behave as opening an own file; with a `viewUrl` the template SHALL be filled with the related record's schema and id. Adding a file SHALL still attach it to the object itself. Without `related`, or with no ids, the card SHALL behave as before.

#### Scenario: An expense claim lists its receipts' images
- **GIVEN** an expense claim whose `receiptIds` name two receipts, each with one image, and a files widget with `props.related` `{ "schema": "Receipt", "ids": "@object.receiptIds" }`
- **WHEN** a user opens the claim's detail page
- **THEN** the files card SHALL list both receipt images

#### Scenario: A record without related ids shows its own files
- **GIVEN** the same widget on a claim without receipts
- **WHEN** a user opens the claim
- **THEN** the card SHALL list the claim's own files and read no other record

@e2e exclude Asserted in tests/components/CnFilesCardRelated.spec.js; the claim page is walked in shillinq tests/e2e/integration-leaves-consume.spec.ts.
