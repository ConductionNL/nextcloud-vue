# A links page section reads its cards from an app endpoint

## Why
A landing page over app configuration (Shillinq's record types, served by `GET /api/custom-record-types`, not a register schema) cannot be declared today: `cardsFrom` reads only a register and schema, a section cannot say it is empty, and a page cannot say why the reader was sent there.

## What changes
- `cardsFrom` takes `url` (with `params` and `responsePath`) instead of `register` and `schema`.
- A section takes `emptyText`, shown when its `cardsFrom` gives no cards.
- The page takes `notice: { fromQuery, text }`, shown with `{value}` filled from that query parameter.

Existing sections with `cardsFrom` over a schema render as before.
