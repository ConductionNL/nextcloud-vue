## ADDED Requirements

### Requirement: The mail tab lets the writer pick the record's documents for the draft

CnMailTab SHALL, when `content.attachments` names an endpoint, list the documents it answers as a multi-select under the template row, and SHALL send the `idField` of each picked document as `{ attachments: [ids] }` in the body of the draft POST, for a template draft, an empty draft and the header's Write mail alike. Without `content.attachments` it SHALL show no picker and SHALL post an empty body. A failed read of the documents SHALL leave drafting usable without documents.

#### Scenario: two documents attached
- GIVEN a case with a decision and a map, and the tab sets `attachments` on the case's files
- WHEN the handler picks both and opens a draft from a template
- THEN the draft POST carries both file ids under `attachments`

#### Scenario: no attachments configured
- GIVEN a tab without `attachments`
- THEN no document picker shows and the draft POST body is `{}`
