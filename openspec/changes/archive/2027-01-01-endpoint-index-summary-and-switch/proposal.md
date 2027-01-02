# An endpoint index shows a summary of its answer, a flag switch and a row modal that reloads

## Why

integriq's Outbound destinations page (`EgressDestinations`) lists rows from `GET /api/egress/destinations`, whose answer also holds a `verdict`, `counts` per zone and the `euOnly` flag, and its header switch `PUT /api/egress/eu-only` answers 409 with a `blocking` list. An index page over an endpoint has no place for the verdict and counts, and the shared `api-call` action shows only the answer's `error` or `message`, so the page cannot be manifest config without losing them (ConductionNL/nextcloud-vue#3927).

## What changes

1. `sourceConfig.summary` on an endpoint index: `{ label, path }` entries read off the same answer as the rows and shown above the list, without a second request.
2. A declared switch bound to a boolean field of the answer, saved with a PUT and `{ enabled }`; a 409 keeps the old state and shows the refusal with the blocking entries named.
3. A row action that opens a registered modal with the row as props reloads the list when the modal reports it saved.

## Impact

`src/composables/indexSources.js` (endpoint source), `src/components/CnIndexPage/CnIndexPage.vue`, `src/css/index-page.css`, `docs/components/cn-index-page.md`. No breaking change: every new key is optional.
