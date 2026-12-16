# An object-list column can carry a template and value rules

## Why
CnDataTable already draws a column `template` (a line built from the row's fields) and `valueWhen` (a value named by
row rules), but CnObjectListWidget copies only a fixed list of column keys to the table and dropped both. A dashboard
list could not read "case type, company" in one cell, nor draw a pill whose words depend on the row.

## What changes
- CnObjectListWidget passes a column's `template` and `valueWhen` to the table, as it passes `secondary` and `firstOf`.
- Nothing else changes: a column without them renders as before.
