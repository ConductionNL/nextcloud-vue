# Index page ranks rows by a field on the records

## Why
`manualOrder` keeps one person's order beside the records. A team backlog (Planninq's project backlog, ConductionNL/planninq#1979) is ordered for everyone, so the rank has to live on each record.

## What changes
An index page takes `rankField`. Rows are ordered by it, a row can be dragged, and the moved record's rank is written so it sorts between its new neighbours. Only changed records are saved. A refused save restores the earlier order. A sort or filter hides the handles and shows a hint.

## Impact
`CnIndexPage`, `CnPageRenderer`, the v2 manifest schema (2.263.0), docs.
