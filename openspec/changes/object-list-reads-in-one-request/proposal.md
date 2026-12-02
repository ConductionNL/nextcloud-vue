# Object list reads in one request

## What was wrong

A manifest dashboard asks OpenRegister one object list per widget
(`GET /api/objects/{register}/{schema}?_limit=…`), each its own request into
the same php-fpm pool. The dossiq Dashboard fires ten of them in one wave;
on the sandbox reference stack each takes 350-820 ms in the page, while the
same read answered inside one PHP process takes 2-24 ms.

## What changes

- `registerTranslations()` installs a request interceptor on the app's
  `@nextcloud/axios` client: a GET to an OpenRegister object list path gets a
  batching adapter. The adapter collects the list GETs of one task and, when
  two or more are asked and OpenRegister advertises
  `openregister.platform.objectReadBatch` (openregister
  `object-list-reads-in-one-request`), sends them as one
  `POST /api/objects/reads`, each read carrying the query string its GET
  would send. Each caller gets the answer's body, status and read headers.
- Every read the batch does not answer 2xx, a read that is alone, a read
  with headers of its own, an abort signal or a non-JSON response type, every
  read of a failed batch and every read on an OpenRegister without the batch
  go out as their own GET through the client's own adapter, unchanged.

## Out of scope

- Reads through `fetch`/`cnFetch` and the object store (they do not go
  through the app's axios client).
- Single-object reads, aggregation reads (their own batch) and writes.
