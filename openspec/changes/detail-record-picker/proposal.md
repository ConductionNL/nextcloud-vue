# Detail picker that follows another field

A manifest detail page can already draw a field as a picker over records of another
schema (`optionsFrom` on the data widget). It could not narrow that list by another
field of the same object, so Shillinq's budget mapping detail kept a hand-written
picker for the general ledger account and the programme, both filtered by the
administration.

## What changes

- A `filter`, `params` or `where` value `@answer.<field>` in a field's `optionsFrom`
  reads that field of the object (an unsaved change first) in `CnObjectDataWidget`.
- The options are read again when that value changes.
- A token whose field has no value is left out of the query, so the list offers every row.

No prop, event or slot is removed; a field without a token reads its source once, as before.
