# mail-tab Specification

## Purpose

TBD - created by archiving change board-mail-tab-hint. Update Purpose after archive.

## Requirements

### Requirement: The template hint reads as a small note

In the board look the mail tab's hint under the template row SHALL be 13px on the normal line height.

#### Scenario: Case mail
- GIVEN the mail tab of case 2026-0110 in the board look
- THEN the first mail row starts within 2px of where DqZaakEmail draws it

### Requirement: The empty draft can stay in the row beside the compose action

With `draft.blankButton: true` CnMailTab SHALL keep the template row's "Empty draft" button while the header carries
`compose`. Without it the row SHALL drop the button when the header carries `compose`, as before. In the board look
the template row's parts SHALL stand 14px 16px apart.

#### Scenario: DqZaakEmail

- **GIVEN** the case Email tab with `headerActions: ["link", "compose"]` and `draft.blankButton: true`
- **THEN** the header shows "Mail opstellen" and the row shows "Concept openen uit sjabloon" and "Leeg concept"

### Requirement: The mail tab lets the writer pick the record's documents for the draft

CnMailTab SHALL, when `content.attachments` names an endpoint, list the documents it answers as a multi-select under the template row, and SHALL send the `idField` of each picked document as `{ attachments: [ids] }` in the body of the draft POST, for a template draft, an empty draft and the header's Write mail alike. Without `content.attachments` it SHALL show no picker and SHALL post an empty body. A failed read of the documents SHALL leave drafting usable without documents.

#### Scenario: two documents attached
- GIVEN a case with a decision and a map, and the tab sets `attachments` on the case's files
- WHEN the handler picks both and opens a draft from a template
- THEN the draft POST carries both file ids under `attachments`

#### Scenario: no attachments configured
- GIVEN a tab without `attachments`
- THEN no document picker shows and the draft POST body is `{}`
