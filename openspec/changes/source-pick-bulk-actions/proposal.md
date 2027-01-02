# Proposal: source-pick-bulk-actions

## Why

An index page whose register and schema the reader picks (`config.sourcePicker: true`, CnIndexSourcePage) cannot list bulk-edit fields ahead of time, and a declared bulk dialog did not learn which register and schema the selection belongs to. OpenRegister's tables page needs both before it can drop its hand-written SearchIndex (ConductionNL/openregister#23585).

## What changes

- `bulkEdit: { fields: "schema" }` offers the listed schema's settable properties.
- CnIndexPage gains `bulkModalProps`, merged into every declared bulk dialog's props under the entry's own; CnIndexSourcePage sets it to the pick.

## Impact

CnIndexPage, CnIndexSourcePage, a new util `src/utils/bulkEditFields.js`, their docs. Existing pages are unchanged: a fixed `bulkEdit.fields` list works as before, and `bulkModalProps` defaults to null.
