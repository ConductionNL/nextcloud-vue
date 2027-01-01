# An endpoint source may wait for a search value

## Why
filinq's entity search is now an index page over the `endpoint` source. Its API refuses an empty search (every search is logged), so the page opened on an error state before anyone typed a value (ConductionNL/filinq#3432).

## What changes
The `endpoint` index source takes `requiresInput: true`. With it, nothing is requested until the search box or one of the source's `searchFields` holds a value; the list stays empty and its count unknown meanwhile. The key itself is never sent.

## Impact
`src/composables/indexSources.js`, `docs/components/cn-index-page.md`, a jest spec. No schema change: `sourceConfig` already accepts other keys.
