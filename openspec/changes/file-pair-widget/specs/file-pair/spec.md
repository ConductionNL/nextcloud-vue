## ADDED Requirements

### Requirement: A file-pair widget shows one file of a record at a time

The `file-pair` widget SHALL read the file ids of a record from the fields `files` names, show the first, and switch to another on its button. It SHALL link the shown file to the viewer. It SHALL say so when the record has no file for the chosen version.

#### Scenario: the redacted copy and the original
- **GIVEN** a record with `anonymizedDocument` 42 and `document` 41
- **WHEN** the widget opens
- **THEN** it SHALL show the preview of file 42
- **WHEN** the user picks "Original"
- **THEN** it SHALL show file 41 and link to `/f/41`

### Requirement: The widget lists the findings of one file with counts

With `findings` the widget SHALL request the findings of the configured file with its id as `fileId`, list them, and show how many have a kept and how many a rejected status.

#### Scenario: kept and rejected findings
- **GIVEN** three findings of file 42, two confirmed and one rejected
- **WHEN** the widget opens
- **THEN** it SHALL list three findings and read "2 kept · 1 rejected"

### Requirement: A detail page loads the record its `idParam` names

A `type: "detail"` page whose `config.idParam` names a route param SHALL load the record that param names, also when the route has an `:id` param for a parent record. Without `idParam` it SHALL keep falling back to `:objectId`, then `:id`.

#### Scenario: a document under a batch
@e2e exclude covered by tests/components/CnPageRenderer.spec.js::type=detail loads the record config.idParam names, not the parent :id (jest)
- **GIVEN** a detail page on `/batches/:id/documents/:docId` with `config.idParam` `@route.docId`
- **WHEN** it opens on `/batches/batch-1/documents/doc-9`
- **THEN** the page SHALL load the record `doc-9`, not `batch-1`
