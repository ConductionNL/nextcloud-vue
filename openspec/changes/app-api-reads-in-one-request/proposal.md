# App API reads in one tick go out as one request

## Why

A detail page mounts many widgets at once and each reads its own source from the app's API. On dossiq's case page, measured on the reference stack, that is 33 reads with no duplicates left and 944 ms over the floor against a budget of 150 ms: the page is bound by round trips. Story: ConductionNL/nextcloud-vue#3679, split from ConductionNL/dossiq#10372.

## What changes

- New `utils/batchedAppReads.js`: an app opts in with `configureAppReadBatching({ app, endpoint })`. GETs of that app's `/apps/<app>/api/` paths asked in the same task go out as one `POST <endpoint>`, following the pattern of `batchedListCount.js`.
- A lone read, a failed batch, a non-2xx entry and an app that did not opt in read as before.
- `CnFactsWidget` source reads, `visibleWhen` endpoint reads and `CnAttentionFlagWidget` read through it.

## Impact

No change for an app that does not opt in. The server side (dossiq's batch endpoint) is ConductionNL/dossiq#10413.
