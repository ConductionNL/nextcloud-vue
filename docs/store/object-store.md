---
sidebar_position: 1
---

# Object Store

The core store system for managing OpenRegister objects via Pinia. The store is **multi-type**: you register object types by slug, then all state and operations are keyed by that type.

## createObjectStore

Factory function that creates a Pinia store with CRUD operations and plugin support.

```js
import { createObjectStore } from '@conduction/nextcloud-vue'

export const useObjectStore = createObjectStore(storeId, options)
```

### Parameters

| Parameter | Type | Description | Default |
|-----------|------|-------------|---------|
| `storeId` | String | Unique Pinia store identifier (e.g., `'myapp-objects'`) | - |
| `options.plugins` | Array | Array of plugin functions to extend the store | `[]` |
| `options.baseUrl` | String | Base API URL override | `'/apps/openregister/api/objects'` |
| `options.state` | Function | Extra state factory — merged after plugin state | `undefined` |
| `options.getters` | Object | Extra getters — merged after plugin getters | `undefined` |
| `options.actions` | Object | Extra actions — merged after plugin actions | `undefined` |
| `options.liveUpdates` | Boolean \| Object | Live-updates control. The [`liveUpdatesPlugin`](./plugins/live-updates.md) is installed **by default**. Pass `false` to opt out, or an options object (e.g. `{ pollIntervalCollection: 15000 }`) to configure the default install. See [Live updates](#live-updates-default-on) below. | `true` |
| `options.organisationUuidGetter` | Function | `() => string\|null` — when set, every request stamps `X-OpenRegister-Organisation: <uuid>` (multi-tenancy). | `null` |
| `options.languageGetter` | Function | `() => string\|null` — when set, every read URL stamps `?_lang=<bcp47>` so OR returns the localised projection (`i18n-api-language-negotiation`). | `null` |
| `options.targetLanguageGetter` | Function | `() => string\|null` — when set, every write request stamps `X-Translation-Target-Language: <bcp47>` so OR authors the payload into `_translations[<bcp47>]` instead of overwriting the source row (`i18n-source-of-truth`). | `null` |

The three getters above are tolerant: a `null` / empty / throwing
return is downgraded to "no stamp" — a buggy getter NEVER breaks an
outbound request. See
[`docs/composables/use-object-store.md`](../composables/use-object-store.md)
for the language-negotiation deep-dive and
[`docs/composables/use-tenant-context.md`](../composables/use-tenant-context.md)
for the tenancy deep-dive.

### Return Value

Returns a `useObjectStore()` composable (Pinia `defineStore` result) with the following.

#### Object Type Registration

| Method | Signature | Description |
|--------|-----------|-------------|
| `registerObjectType` | `(slug, schemaId, registerId, { registerSlug?, schemaSlug?, collectionUrl? })` | Register an entity type with its OpenRegister schema and register IDs. With `collectionUrl`, `fetchCollection` lists from that endpoint (`_order` sent as `_order[key]=dir`) while every other call keeps the register/schema URL |
| `unregisterObjectType` | `(slug)` | Unregister a type and clear all its state |

#### CRUD Operations

| Method | Signature | Description |
|--------|-----------|-------------|
| `fetchCollection` | `(type, params?, options?)` | Fetch paginated list for a type; results stored in state. A failure is recorded on `errors[type]`, which every call for the type shares: a call clears it when it starts and a success leaves it alone, so it does not say which request failed. Pass `options.outcome` (a plain object) to learn THIS call's result: the store sets `outcome.error` to the error it recorded, or `null` on success. Callers that join a deduplicated in-flight request (live updates) get that request's result. Without the option nothing changes |
| `fetchCollectionForOptions` | `(type, params?)` | Fetch a collection WITHOUT writing `collections[type]`/`pagination[type]`/`loading[type]`/`errors[type]`. Use for reference-picker/search-option lookups on a type that may also be driving a mounted `CnIndexPage` (e.g. a self-referencing schema) — `fetchCollection` would otherwise overwrite that list's rows and count. Whole rows it reads (no `_fields`) are remembered by object id for two minutes, shared by the stores of one pinia, so a reference label/colour lookup of the same objects (`useRefLabels`) needs no request of its own. |
| `knownRow` | `(id)` | A whole row an options read fetched in the last two minutes, by object id, from any store of this pinia; `null` when none. Every write through a store (`saveObject`, `patchObject`, `deleteObject`, `deleteObjects`) forgets them all. |
| `knownRowsSettled` | `()` | Settles once the whole-row options reads running now in this pinia have finished (`true`), at once with `false` when none runs; after two seconds it settles (`true`) even if a read still runs, so a stalled read cannot hold a lookup. A reference lookup that misses `knownRow` waits for it and looks again before it sends its own request. |
| `fetchObject` | `(type, id, options?)` | Fetch single object by type and ID; cached in state. `options.extend` is an array of `_extend[]` values (for example `["@self.can"]`) for markers OpenRegister returns only on request |
| `saveObject` | `(type, objectData)` | Create (no `id`) or update (with `id`) an object |
| `patchObject` | `(type, id, changes)` | Write only `changes` (a PATCH); every other key keeps its stored value |
| `deleteObject` | `(type, id)` | Delete object by type and ID |
| `deleteObjects` | `(type, ids)` | Delete multiple objects in parallel; returns `{ successfulIds, failedIds }` for partial success/failure |

Search is done by passing `_search` (and optionally filters) in `params` to `fetchCollection`. Use `setSearchTerm(type, term)` and `getSearchTerm(type)` for UI state.

#### State and Getters

State is stored **per type**. Use getters to read it; do not rely on raw state shape.

| Getter | Signature | Description |
|--------|-----------|-------------|
| `getCollection` | `(type)` | Current list of objects for that type (array) |
| `getObject` | `(type, id)` | Cached single object, or null |
| `getPagination` | `(type)` | `{ total, page, pages, limit }` for that type |
| `isLoading` | `(type)` | Whether that type is currently loading |
| `getError` | `(type)` | Last error for that type (ApiError or null) |
| `getSearchTerm` | `(type)` | Current search term for that type |
| `getSchema` | `(type)` | Cached schema for that type (from `fetchSchema`) |
| `getFacets` | `(type)` | Facet data for that type (from collection fetch) |
| `objectTypes` | — | Array of registered type slugs |

Internal state (for reference): `objectTypeRegistry`, `collections`, `objects`, `loading`, `errors`, `pagination`, `searchTerms`, `schemas`, `facets`.

### Usage

```js
import { createObjectStore } from '@conduction/nextcloud-vue'
import { filesPlugin, auditTrailsPlugin, relationsPlugin } from '@conduction/nextcloud-vue'

export const useObjectStore = createObjectStore('myapp-objects', {
  plugins: [filesPlugin, auditTrailsPlugin, relationsPlugin],
})

// In a component
const store = useObjectStore()
store.registerObjectType('contact', 'schema-id', 'register-id')
await store.fetchCollection('contact', { _page: 1, _limit: 20 })

// Read list and pagination via getters
const list = store.getCollection('contact')
const pagination = store.getPagination('contact')
```

### Live updates (default-on)

Every store created via `createObjectStore` ships with the
[`liveUpdatesPlugin`](./plugins/live-updates.md) installed, so
`store.subscribe(type, id?)` / `store.unsubscribe(handle)` and the
`liveStatus` / `liveSubscriptions` / `liveLastEventAt` state are available
out of the box.

**The default install is fully inert until the first `subscribe()` call**: no
`@nextcloud/notify_push` probe, no websocket connection, no polling timers,
and no request-dedup wrapping happen before that. Apps that never call
`subscribe()` see zero behaviour change.

```js
// Default: live updates available, nothing active until subscribe()
const useMyStore = createObjectStore('myapp-objects')

// Opt out entirely — no subscribe/unsubscribe actions, no live state
const useStaticStore = createObjectStore('myapp-static', { liveUpdates: false })

// Configure the default install
const useFastStore = createObjectStore('myapp-fast', {
  liveUpdates: { pollIntervalCollection: 15000 },
})

// The default instance is installed BEFORE options.plugins, so a consumer
// plugin that defines its own subscribe/unsubscribe (or live state keys)
// keeps collision priority over the default install.

// Explicitly passing the plugin still works and is NOT double-installed —
// the explicit instance (and its options) wins.
import { liveUpdatesPlugin } from '@conduction/nextcloud-vue'
const useExplicitStore = createObjectStore('myapp-explicit', {
  plugins: [liveUpdatesPlugin({ pollIntervalObject: 30000 })],
})
```

## useObjectStore

The return value of `createObjectStore` — a standard Pinia composable. Call it inside `setup()` or `<script setup>` to access the store instance.

## emptyPaginated

Helper that returns an empty pagination state object (used by sub-resource plugins, not the main store's pagination getter):

```js
import { emptyPaginated } from '@conduction/nextcloud-vue'

const pagination = emptyPaginated()
// { results: [], total: 0, page: 1, pages: 0, limit: 20, offset: 0 }
```

Useful for initializing component state before data loads. Accepts an optional `limit` argument (default 20).

## Edits write only what changed

A form shows some of an object's keys. Writing the whole form back with PUT drops every key the form does not show, such as a status's `capacity` saved from a form that has no such field. So the library's edit saves (an index page's edit dialog, the detail page's edit form, `CnObjectDataWidget` inline and dialog edits) go through `saveEdited(store, type, original, formData)` from `utils/saveEdited.js`. It PATCHes the keys whose value differs from the object as it was loaded, by content, and sends nothing when nothing changed. A key the form leaves out is not a change. A create, or a store without `patchObject`, still uses `saveObject`.
