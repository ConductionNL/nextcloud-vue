# Proposal: saved-view-columns-show

## Why

A saved view may lay its own `columns` over an index page (`overrides.columns`). On a self-fetching page the visible-column set is seeded once, from the page's own columns, when the page opens. The view's columns then pass through that old set: a view column the sidebar governs (a schema property) that the page's set does not name is hidden, and a page column the set names is appended again.

Seen live on dossiq's KvK werkvoorraad view (board DqWorkQueue): the view declares Zaak, Onderneming, KVK-nummer, Stap, Status, Termijn and Behandelaar; the table showed Zaak, Stap, Status, Termijn, Behandelaar, Case type and Team. Onderneming and KVK-nummer read the case's `properties`, which the page's set does not name; Case type and Team came back from the page's set.

## What changes

1. `useSelfFetchList` watches the page's declared columns. When they change and the visible-column set is still the one seeded from the previous columns, the set is seeded again from the new ones. A set the person changed in the Columns tab is kept.
2. `configuredVisibleColumnKeys()` (exported) names the keys a column list starts with: every declared column except one marked `hidden: true`.

## Rollback

Revert the commit; views fall back to the page's visible-column set.
