# configureAppReadBatching

Opts an app into batched reads of its own API. A detail page mounts many widgets at once, and each one reads its own source. Without batching, every read is a separate round trip. With it, the GETs of `/apps/<app>/api/...` that start in the same task go out as one POST.

```js
import { configureAppReadBatching } from '@conduction/nextcloud-vue'

configureAppReadBatching({ app: 'dossiq', endpoint: '/apps/dossiq/api/batch-reads' })
```

| Parameter | Type | Description |
|---|---|---|
| `config.app` | `string` | The app id. Required; a missing id throws. |
| `config.endpoint` | `string \| null` | App-absolute path of the app's batch-read endpoint. `null` or empty opts the app out again. |

## The endpoint contract

The library posts `{ "reads": ["/apps/dossiq/api/cases/1/completeness", ...] }`, at most 25 distinct paths per request. Each path may carry its query string. The endpoint answers `{ "results": [{ "status": 200, "body": { ... } }, ...] }`: one entry per path, in the same order, with the status and body the single GET would have returned for this user. It must run every path through the app's own route, controller and middleware, so no access check is skipped.

## What falls back

These go out as their own GET, exactly as before:

- a read that is alone in its task;
- every read of a batch that fails, or whose answer has the wrong number of entries;
- an entry that answered anything other than 2xx (the caller's own GET then gets its real error);
- every read of an app that did not opt in, and any URL with a scheme or host.

The widgets that read through it: `CnFactsWidget` sources, `visibleWhen` endpoint conditions and `CnAttentionFlagWidget`. Identical paths in one batch are sent once.
