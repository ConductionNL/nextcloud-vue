# Proposal: chart-reference-labels-by-key

## Why

A chart grouped by a reference field (`groupBy.reference`) read every group key's object on its own
(`GET objects/{register}/{schema}/{key}`): the dossiq Dashboard sent twelve such reads as its last wave (perf lane,
29 Nov 2026). pipelinq Operational's "Requests by category" chart keys its groups on the category's `key` field
(`reference.keyField: "key"`), which the chart ignored, so it read `ticketCategory/<key>` one key at a time (4 Dec 2026).

## What changes

`resolveGroupByLabels` reads every group's object in one list request: `_ids=<keys>` for keys that are object ids, and
a list filtered on `keyField` (`<keyField>[]=<key>...`) when the reference names another key field. A key the id read
lacks is read on its own as before; a key the answered `keyField` read lacks names no object and shows the raw key. A
failed list read falls back to the single reads.
