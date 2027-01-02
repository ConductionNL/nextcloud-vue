# A lines field fills its rows from a source

## Why

A receipt form loads the lines of the purchase orders the user picked and asks per line for the quantity received. Without a way to say so in the manifest, it needs a hand-written view (ConductionNL/shillinq#5508).

## What changes

- A `lines` field takes `rowsFrom: { url | register + schema, params | filter, map }`. Rows are filled from the source records, one row per record, the mapped sub-fields set.
- The source is read again when an `@answer.<key>` it names changes. A list-valued answer reads it once per value.
- Rows are recognised by the record's id: rows of records still loaded keep the user's edits, rows of removed records go, rows of new records are added, and rows added by hand stay. The id is not sent on submit.
- A source that fails or answers nothing leaves the user's own rows, or the `minItems` empty rows.

## Out of scope

- Paging a source of more than 500 records.

## Story

ConductionNL/nextcloud-vue#4014
