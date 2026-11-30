## ADDED Requirements

### Requirement: A host can name the only path a file opens through

`CnFilesCard` and `CnFilesTab` SHALL accept a `viewUrl` template with `{register}`, `{schema}`, `{objectId}` and `{fileId}` placeholders. When it is set, opening a file SHALL open the filled path in a new tab and SHALL NOT open the Viewer, the in-page preview or the Files app. `CnFilesTab` SHALL then show the plain file list without the folder browser, without thumbnails and without the actions that reach the stored file (Office, Download, Details, Show in Files, Copy link). Without a `viewUrl` both behave as before.

#### Scenario: A paper opens through the host's view path
- **GIVEN** an agenda item's Documents leaf with `viewUrl` `/apps/decidiq/api/papers/{schema}/{objectId}/{fileId}/view`
- **WHEN** a member clicks the paper with file id 7
- **THEN** a new tab SHALL open `/apps/decidiq/api/papers/agenda-item/<item id>/7/view`
- **AND** the Viewer SHALL NOT open

#### Scenario: No other way to the stored file
- **GIVEN** the files tab with a `viewUrl`
- **WHEN** it lists the object's files
- **THEN** no folder browser, thumbnail, Office, Download, Details, Show in Files or Copy link SHALL be offered

@e2e exclude Asserted in tests/components/CnFilesViewUrl.spec.js; the host's view path is the consuming app's and is walked there.
