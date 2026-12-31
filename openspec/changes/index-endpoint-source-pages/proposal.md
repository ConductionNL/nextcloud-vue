# Proposal: index-endpoint-source-pages

## Summary

An index over the `endpoint` source lists the first answer of its endpoint and draws no pager. OpenRegister's duplicate candidates endpoint answers 20 pairs a page with `limit`, `offset` and `total` (story ConductionNL/openregister#21763), so converting that page to a shared index would lose its paging.

## What changes

- `sourceConfig.pages: true` makes the `endpoint` source a paging source, as `tasks` already is: the page draws its pager, sends `limit` and `offset` (20 a page, `sourceConfig.limit` sets another), and reads the total at `totalPath`.
- `pages` is a source key, never sent as a query parameter.

## Scope

nextcloud-vue only. Without `pages: true` an endpoint index behaves as before.
