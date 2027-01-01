# Reports page cards from objects

## Why

`CnReportsPage` takes only a static `config.cards` list, so OpenRegister's reports page, which draws one card per report dashboard object, cannot use it (openregister#21762).

## What changes

- `config.cardSource` (`{ url, responsePath?, fields?, route, params? }`) reads objects from an endpoint and draws one card per object, next to any declared cards. `fields` maps the object's fields to the card's `id`, `label`, `description`, `category`, `meta` and `pill`; the card opens `route` with `params` (default the object's id).
- A card location may carry `params`.

## Impact

- `src/components/CnReportsPage/CnReportsPage.vue`, `docs/components/cn-reports-page.md`, `tests/components/CnReportsPageCardSource.spec.js`.
