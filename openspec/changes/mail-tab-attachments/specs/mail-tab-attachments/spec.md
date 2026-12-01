## ADDED Requirements

### Requirement: The mail tab puts picked documents on the draft

CnMailTab SHALL, when `content.draft.attachments` names a documents endpoint, list the record's documents in a
multi-select and post the picked documents' ids with the draft as `attachments`. With nothing picked it SHALL post an
empty body, as before. A pick that is no longer in the list SHALL be dropped when the list is read again. Without
`draft.attachments` the tab SHALL draw no picker.

#### Scenario: Two documents attached
- GIVEN a case with a decision and a map, and the Email tab names the case's documents under `draft.attachments`
- WHEN the handler picks both and opens a draft
- THEN the draft POST carries both documents' ids as `attachments`

#### Scenario: No documents endpoint
- GIVEN the tab has no `draft.attachments`
- THEN no picker shows and the draft POST body is empty
