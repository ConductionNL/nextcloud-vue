# The mail tab lets the writer attach the record's documents to the draft

## Why

dossiq's capability row 6.3 (REQ-CRS-33, change `capability-rows-say-the-whole-capability` 1.16): a handler composing a mail from a case picks documents of that case as attachments, and the draft carries them. CnMailTab, the case E-mail tab, had no way to pick documents: its draft POST carried an empty body, so the app could not know which documents to put on the draft.

## What changes

- `content.attachments` (optional, `endpointSource`-shaped: `url`, `responsePath`, `labelField`, `idField`, `label`, `emptyText`) lists the record's documents as a multi-select under the template row.
- The draft POST (template, empty draft and the header's Write mail) carries `{ attachments: [ids] }`, the `idField` of each picked document. The app's endpoint puts them on the draft.
- Without `attachments` nothing changes: no picker, and the POST body stays `{}`.
- A failed documents read leaves drafting usable without documents.
