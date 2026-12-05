---
kind: code
---

# Proposal: aggregate-list-op

## Summary

A table column with an `aggregate` block can count related records or show the
highest value of one of their fields. It cannot show WHICH related records a
row has. An overview of process definitions wants exactly that in one cell: a
case type's steps, read from its status types, in order. Today that takes a
custom cell or a column the app fills itself.

## What changes

1. `aggregate.op` takes `"list"`, with `field` (the value to show), `sort` (the
   field to order by, numbers compared as numbers), `separator` (default `", "`)
   and `limit` (default 500).
2. When `where` links the related records to the row through exactly one
   `"@self.<path>"` key, every visible row is read in ONE list request, the key
   carrying the rows' values as a list; the answer is split back per row on
   that key. Otherwise each row is read on its own.
3. A row with nothing to list reads `zeroLabel` or `—`, as a `max` does.

Column objects in the manifest schema already allow any key, so the schema does
not change.
