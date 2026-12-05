# Proposal: files-card-lists-related-records-files

## Summary

`CnFilesCard` takes a `related` prop, `{ schema, ids }`: the records of one schema (same register) whose files the card lists next to the object's own. A manifest writes it on an `integration` `files` widget as `props.related`, with `ids` usually a token such as `@object.receiptIds`.

## Why

shillinq REQ-CPA-005 ("an expense claim shows all of its receipt evidence"): a claim's evidence is the images stored on the receipts its `receiptIds` name, not files on the claim itself. The claim's files widget listed only the claim's own folder, so the claim page showed none of its receipts (live e2e `integration-leaves-consume`, 30 Nov 2026). A bespoke widget per app would repeat the same fetch; the card already reads one object's files.

## What changes

- `CnFilesCard` `related`: after the object's own files it reads the files of every record in `related.ids` under `related.schema` (same register) and lists them in the same list, each row once (by file id).
- A related row opens through the same opener; with a `viewUrl` the template is filled with the related record's schema and id, so the host still sees the opening.
- Add (the header button) still attaches to the object itself.
- Without `related` (or with no ids) nothing changes.

`related` is a nested object on purpose: `CnDetailWidgetHost` holds a widget back while a top-level token prop has no value, and a claim without receipts must still show its own files.
