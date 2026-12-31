# An endpoint index source fills the path tokens of its url

## Why
OpenRegister's duplicate candidates page (openregister#21763) lists pairs from
`/api/objects/duplicates/{register}/{schema}`, an endpoint that takes the register and schema in its path. The
`endpoint` index source sends its `url` through `generateUrl` as written, so the tokens reach the server literally and
the page cannot be declared as a shared index. It stays a bespoke view (`DuplicatesIndex`) for that one gap.

## What changes
- The `endpoint` source fills each `{name}` token of its url from the config key of the same name, encoded, and leaves
  that key out of the query parameters. A url without tokens is requested as before.
- A token without a value (no register chosen yet) requests nothing and is not an error: the list stays empty, with no
  refusal, no failure and no console error. A count answers `NaN`, as for any config it cannot request.
- `CnIndexPage` gives the endpoint source the page's `register` and `schema` for exactly the tokens its url names, and
  reloads from the first page when either changes. A `sourceConfig` key of the same name wins. No other endpoint page
  gains a parameter.

No prop, event or slot changes.

Refs: openregister#21763.
