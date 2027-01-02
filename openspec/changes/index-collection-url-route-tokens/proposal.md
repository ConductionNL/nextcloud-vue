# An index page's collectionUrl takes values from the route

A list over several register/schema pairs scoped by a route parameter (OpenCatalogi's publications of one
catalog) needed a hand-written page. `config.collectionUrl` now takes `:name`, `{name}` and `@route.name`.

Story: ConductionNL/nextcloud-vue#4012. `collectionUrl` is an open config key in the schema, so no schema change.
