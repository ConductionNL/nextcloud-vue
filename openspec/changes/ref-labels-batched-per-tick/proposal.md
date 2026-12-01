# Proposal: ref-labels-batched-per-tick

## Why

A detail page's status pill reads its referenced object twice or three times: `useRefLabels.resolve` fetches once per call, and the pill calls it for the label and, in strict mode, for its colour and its icon, all in the same tick. On a dossiq case page that is `statusType?_ids=<id>&_fields=name,title` and the same id again with `_fields=colour` (PERF-HANDOFF, b-keepiq 28 Nov 21:55Z). Every page that shows a pill with a label and a look pays one or two extra requests.

## What changes

- `createRefLabelResolver` queues the ids it still has to read per store and object type, and sends one `fetchCollectionForOptions` after the current tick with the union of the ids and fields of every call made in that tick. Each call still picks its own value (label with fallback, or the strict field) from the shared rows and caches it as before.
- Calls in later ticks start a new read; cache, invalidate and the null-on-failure contract are unchanged.

## Rollback

Revert the commit: each call reads on its own again.
