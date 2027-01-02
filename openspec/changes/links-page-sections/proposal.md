# Links page sections

## Why

A `type: "links"` page draws one flat list of cards grouped by category. Cluster landing pages such as shillinq's seven
overview pages need titled sections, sections whose cards come from a schema, and a stats row per section, so they are
still hand-built `type: "custom"` pages. Story: ConductionNL/nextcloud-vue#3777.

## What changes

- `CnLinkCardsPage` takes `sections`: each a title with its own `cards`, optional `cardsFrom` (one card per record of a
  schema, linked to a route with the record id) and optional `stats` drawn above the section's cards.
- The v2 manifest schema accepts `sections` on a links page; a links page needs `cards` or `sections`.

## Impact

Additive: a page without `sections` renders as before.
