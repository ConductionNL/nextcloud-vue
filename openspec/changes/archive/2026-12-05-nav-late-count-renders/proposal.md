---
kind: code
---

# Proposal: nav-late-count-renders

## Summary

A filtered menu count that lands after the navigation's first render did not
always show. On the KvK stack the Queue entry's `@myTeam` count was fetched
and resolved (`resolveCount` answered 40, the provided count map held it), yet
no badge was drawn, while the My work entry beside it drew its count. The
difference: Queue links to a saved view (`route` plus `query`), so CnAppNav
gives NcAppNavigationItem an `href`, and NcAppNavigationItem renders an `href`
entry's content through NcVNodes rather than RouterLink. A `#counter` slot
that appears after that entry's first render was not drawn.

CnAppNav now keys each entry on whether it shows a count, so the entry
remounts once when its count first appears, with the counter in place from
its first render. Nothing about an entry's look changes: an entry without a
count renders exactly as before, and an entry whose count is already there
at mount keeps a stable key.

## Why not always render the counter slot

NcAppNavigationItem draws its utils box (min-width of a clickable area)
whenever a `#counter` slot exists. Always passing the slot would narrow the
label of every zero-count entry, a visual change on every app.
