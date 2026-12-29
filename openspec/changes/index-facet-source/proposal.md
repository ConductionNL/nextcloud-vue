# Index facets from their own endpoint

An object index can take its sidebar facets from a separate endpoint that answers with dimensions, counts and the ids each value matches, so catalogue and mapping lists need no custom page. Story: ConductionNL/nextcloud-vue#3776.

## What changes

- `CnIndexPage` takes `facetSource` (`{ url, params? }`), reads it once, and feeds the sidebar from it.
- Ticked values narrow the rows to the matched ids and recount the other values.
- Declared `filters` (search, year, number range, date range) follow in a later commit of the same story.
- The v2 manifest schema accepts `config.facetSource` on an index page.
