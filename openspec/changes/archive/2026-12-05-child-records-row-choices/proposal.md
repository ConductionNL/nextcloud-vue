# Proposal: child-records-row-choices

## Why

A product line names the product's variant by its code (pipelinq change `specify-capability-rows`,
task 29.1, requirement "A product keeps attributes and variants with their own code and price").
Today the code is typed in the row's edit dialog: `CnChildRecordsField` has no way to offer a cell
the values that belong to the record the row was picked from, so the user has to know the code.

## What changes

- `config.addFrom.choices` on `CnChildRecordsField`, as `{ <rowKey>: { path, value, label? } }`. A
  cell of that row key draws a select of the entries in the list at `path` on the row's picked
  source record (the product's `variants`), storing the entry's `value` key (`sku`) and showing its
  `label` key (`name`). Choosing one writes the row key, so an `addFrom.resolve` that names it in
  `when` asks again.
- The source record is the one the row was added from; for rows loaded from the server it is read
  once by the row's `@id` key. A row whose record has no such list keeps the plain cell.
- `utils/childRecordResolve`: `choicesFromSource`.
- Without `choices` the field behaves as before.
