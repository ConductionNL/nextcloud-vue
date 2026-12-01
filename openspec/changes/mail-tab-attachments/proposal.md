# The mail tab puts picked documents on the draft

## Why

dossiq row 6.3 (capability-rows-say-the-whole-capability 1.16, REQ-CRS-33): a handler composing a mail from a case picks
documents of that case as attachments, and the draft carries them. CnMailTab had no way to pick documents, so the
draft endpoint never learnt which ones to attach.

## What changes

- `content.draft.attachments` (`{ url, responsePath?, labelField?, idField? }`) reads the record's documents into a
  multi-select under the template row.
- The draft POST carries the picked ids as `{ attachments: [id, ...] }`; with nothing picked the body stays `{}`.
- A pick that is no longer listed is dropped on the next read. Without `draft.attachments` nothing changes.
