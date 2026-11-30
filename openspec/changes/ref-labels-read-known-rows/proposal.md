# Proposal: ref-labels-read-known-rows

## Why

dossiq Cases (perf lane, 29 Nov 2026, reference stack): ~96 ms after the list lands, a fourth request wave runs.
Two of its four requests are the Type and Status badge colours (`objects/dossiq/42?_ids=..&_fields=colour`,
`objects/dossiq/statusType?_ids=..&_fields=colour`). dossiq already read every case type and status type in full at
~1 s, in its own object store and under its own type keys (registered by register/schema id). `useRefLabels` reads
the library's store and resolves the reference to a different type key, so it never saw those rows.

## What changes

`fetchCollectionForOptions` remembers the whole rows it reads (not a `_fields` read) by object id for two minutes.
The rows are shared by the stores of one pinia. Every write through any of those stores forgets them. The new action
`knownRow(id)` answers from them, and `useRefLabels` reads it before it queues a request. Object ids are unique, so
the type key a row was read under does not matter.
