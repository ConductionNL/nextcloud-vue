# detail-page-record-read Specification

## Purpose

TBD - created by archiving change detail-page-record-read-once. Update Purpose after archive.

## Requirements

### Requirement: The detail page takes the renderer's read of its record

When the page renderer has started a read of a detail page's record, the detail page's first read of that record SHALL use that read and SHALL NOT send a second GET, provided it reads through the same store, for the same type and id, with the same `_extend[]` values, within 10 seconds of the renderer's read starting. A remembered read SHALL be taken at most once; every later read of the record SHALL ask the server.

#### Scenario: A case page opens
- **GIVEN** a detail route for case `c-1` whose renderer reads `objects/dossiq/case/c-1`
- **WHEN** the detail page mounts and reads its record
- **THEN** one GET of the record is sent and the page shows its answer

#### Scenario: A refresh reads again
- **GIVEN** a detail page that took the renderer's read
- **WHEN** the page refreshes its record
- **THEN** a new GET is sent

#### Scenario: Other read options read afresh
- **GIVEN** a renderer read with `_extend[]=@self.can`
- **WHEN** the detail page reads the record without `_extend[]`
- **THEN** the detail page sends its own GET

### Requirement: The live-updates read keeps the caller's read options

With live updates on, `fetchObject(type, id, options)` SHALL send the `_extend[]` values the caller passes, and SHALL share an in-flight read only with callers that pass the same `_extend[]` values.

#### Scenario: A rights read while live updates are on
- **GIVEN** a store with the live-updates plugin and an active subscription
- **WHEN** a page reads a record with `extend: ['@self.can']`
- **THEN** the GET carries `_extend[]=@self.can`

### Requirement: A user name lookup that is running is shared

When `resolveNextcloudUser` is called for a uid while a lookup of that uid is still running, the library SHALL share that lookup and SHALL NOT send a second autocomplete request. Once the lookup settles the running lookup SHALL be forgotten; a later call SHALL be answered from the tab's remembered names when the lookup found the user (data-display: a resolved display name is remembered in the tab for five minutes), and SHALL send a new request otherwise.

#### Scenario: A header and a data card name the same person
- **GIVEN** a record page that shows `hanna.bos` in its header meta line and in a data card
- **WHEN** both resolve the name at the same moment
- **THEN** one `core/autocomplete/get?search=hanna.bos` request is sent
