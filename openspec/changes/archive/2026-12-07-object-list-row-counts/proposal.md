# A widget list column can count related objects per row

## Why

dossiq's role types table (DqCaseTypeStatuses, Roltypen) draws an 'In gebruik' column: how many case roles use each role type. CnIndexPage already counts a related list per row through a column's `countFrom`, but CnObjectListWidget dropped `countFrom` from its columns, so a list on a detail page or a tab could not show it.

## What changes

- CnObjectListWidget keeps a column's `countFrom` and counts it for the shown rows, in one batch through `fetchListTotals`, the same as CnIndexPage (`utils/rowCountColumns.js`).
- The cell is a pill with the count, "None" for 0, nothing while counting or after a failed count.
