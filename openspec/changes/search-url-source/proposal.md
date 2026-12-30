# A search page can search an endpoint of the app

## Why

OpenCatalogi's `/search` page searches its federation (`/api/federation/publications`), not one OpenRegister list. A manifest `type: "search"` page could only search OpenRegister lists, so OpenCatalogi kept a hand-written `FederationSearch` view around `CnSearchPage`. The story is ConductionNL/opencatalogi#4124: every page becomes manifest config over shared widgets.

## What changes

- A `sources` entry of `CnSearchPage` may name a `url` instead of `register` and `schema`: a path under the Nextcloud root that answers `{ results, total }` or `{ results, pagination: { total } }`.
- `titleField`, `snippetField` and the new `subtitleField` read the found row by dot-path.
- `route` may be a route object (`name`, or `nameField` with `nameMap` and a `*` default, `params` and `query` with `{path}` placeholders), so a result opens a page chosen by a value of the row.
- The `result-click` event carries the found row as `row`.

A string `route` and a `register`/`schema` source behave as before.

## Impact

`CnSearchPage` and a new `src/utils/searchSourceRoute.js`. No prop, event or slot is removed.
