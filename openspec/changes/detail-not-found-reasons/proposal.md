# A detail page's not-found state shows the reason the endpoint answered

A public verify page is a detail page over an app endpoint that answers a denial as 404 with `{ reason }`.
Its not-found state could only say "This item does not exist", or be replaced through the `#not-found` slot,
which a manifest cannot fill. `config.notFoundReasons` now picks the message by the reason the endpoint
answered.

Story: ConductionNL/nextcloud-vue#4015. Needed by ConductionNL/learniq#4633.
