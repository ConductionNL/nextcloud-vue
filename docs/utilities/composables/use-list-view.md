---
sidebar_position: 1
---

# useListView

Composable that backs a list/index view. Two calling styles are supported:

- **Object-store API** (`useListView(objectType, options)`) — wires straight into [`useObjectStore`](../../store/object-store.md), loads the schema and collection, manages search/sort/filter/pagination state, and optionally sets up sidebar facet wiring on mount. This is the recommended entry point for new code that uses the object store.
- **Legacy API** (`useListView(options)`) — takes an options bag with `fetchFn`, `saveFn`, etc. Preserved for pre-store consumers; no new behaviour is added here.

Both return reactive state + debounced event handlers that map 1:1 onto [`CnIndexPage`](../../components/cn-index-page.md) props and events.

## Signature — object-store API

```js
import { inject } from 'vue'
import { useListView } from '@conduction/nextcloud-vue'

const {
  schema, objects, loading, pagination,
  searchTerm, sortKey, sortOrder, activeFilters, visibleColumns, pageSize,
  onSearch, onSort, onFilterChange, onPageChange, onPageSizeChange, refresh,
} = useListView('client', {
  sidebarState: inject('sidebarState', null),
  defaultPageSize: 20,
  debounceMs: 300,
  defaultSort: { key: 'createdAt', order: 'desc' },
})
```

### Parameters

| Arg | Type | Description |
|-----|------|-------------|
| `objectType` | `string` | Slug registered in the object store (e.g. `'client'`, `'source'`). |
| `options.objectStore` | `object` | Custom store instance from `createObjectStore(id)`. Defaults to the shared `useObjectStore()` singleton. |
| `options.sidebarState` | `object \| null` | Reactive sidebar state from `inject('sidebarState')`. When provided, `setupSidebar`/`teardownSidebar` run on mount/unmount and facet data is pushed on store updates. |
| `options.defaultPageSize` | `number` | Initial `_limit`. Default `20`. |
| `options.debounceMs` | `number` | Search debounce. Default `300`. |
| `options.defaultSort` | `{ key, order }` | Applied on mount. `order` is `'asc'` or `'desc'`. |
| `options.fallbackOrder` | `() => { key, order } \| null` | Getter for an order sent as `_order` on every fetch while no sort is chosen. A chosen sort replaces it. Default none. Used by `CnIndexPage` to order a ranked list (`rankField`) on the server, so page 2 continues where page 1 stops. |
| `options.defaultActiveFilters` | `object` | Initial facet-filter map, applied on mount. Used by `CnIndexPage` to restore filters deep-linked in the route query so a shared link opens on the same filtered list. Default `{}`. |
| `options.defaultSearchTerm` | `string` | Initial search term, applied on mount. Used by `CnIndexPage` to restore `_search` from the route query. Default `''`. |
| `options.defaultVisibleColumns` | `Array<string> \| null` | Initial visible-column key set. Seeds the sidebar's Columns tab with the curated default (e.g. a manifest `columns` list) so toggles add/remove from it. Omit (or `null`) for schema-driven tables where every column starts visible. |
| `options.fixedFilters` | `object \| () => object` | A filter map (or a getter returning one) merged into **every** fetch *after* the user's `activeFilters`, so the fixed entries always win over a colliding facet filter. A getter is re-read on each fetch — pass one to derive the map from reactive sources (e.g. route params). Default `{}` — omitting it is behaviourally identical to before. Used by `CnIndexPage` to apply a route-param-scoped `pages[].config.filter`. |
| `options.extend` | `string[] \| () => string[]` | OpenRegister `_extend[]` values forwarded on **every** fetch, e.g. `['calculations']`. A schema's `x-openregister-calculations` entries declared `materialise: false` are virtual: `RenderObject` evaluates them only when the caller asks through `_extend`, so without this a declared calculation is absent from every row and its column renders empty. A getter is re-read on each fetch. Entries that are not non-empty strings are dropped; when nothing survives, no `_extend` is sent. Default `[]` — omitting it is behaviourally identical to before. Used by `CnIndexPage` to forward `pages[].config.extend`. |
| `options.defaultVisibleColumns` | `Array<string> \| null` | Initial visible-column set for the persisted `visibleColumns` ref. When `null` (the default), every column declared by the consuming page is visible on first mount; pass an explicit list to start with a curated subset that the user can then expand via the column-picker. |

### Return value

Store-derived refs (read-only from the component's perspective):
- `schema` — JSON Schema loaded via `objectStore.fetchSchema(objectType)` on mount.
  The first page waits for it only on a first visit: the store adds `_facets=extend` once it holds a
  facetable schema, so each mount records in `localStorage` (`cn-list-facetable:<register>/<schema>`)
  whether this schema asks for facets, and a later mount sends the first page beside the schema request
  with that choice. A schema that contradicts the record reads the page again and corrects it. A
  `@myTeam` filter is never sent as the literal token: the read waits for the team.
- `objects` — Current collection (`objectStore.collections[objectType]`).
- `loading` — `objectStore.loading[objectType]`, **plus** the mount sequence that precedes the first fetch. `onMounted` awaits `fetchSchema()` before requesting any rows, and the store's own flag only rises once `fetchCollection` runs — so a list that reported only the store flag was "not loading" with zero rows for the length of the schema round trip, and consumers painted their empty state before anything had been asked for. It now reads `true` from creation until the first fetch has been issued (or the mount sequence has failed).
- `pagination` — `{ total, page, pages, limit }`, defaulted when the store hasn't populated yet.
- `error` — The outcome of the most recently started `refresh()`'s OWN request: the error the store recorded for it, `null` after a success, or the thrown error when building the params or `fetchCollection` throws (`refresh()` still rethrows it). It is read from the call's `options.outcome` (see [`fetchCollection`](../../store/object-store.md)), not from the shared `errors[objectType]`, which a call clears only when it starts and which an older failure can leave set over a newer success. A response that settles after a newer refresh has started does not change it, and a refresh that joins a deduplicated in-flight request gets that request's result. A store whose `fetchCollection` ignores `options.outcome` falls back to `errors[objectType]`, which is not race-safe. The store keeps the previous `objects` and `pagination` on a failed fetch and this composable leaves them as they are, so read `error` to tell stale rows from current ones (`CnIndexPage` shows its error state while it is set). A fetch made outside `refresh()`, such as a live-update refetch, never sets it, but one that stores new rows while no `refresh()` is pending clears it, so a list that failed transiently recovers on the next successful background fetch.

Local state refs:
- `searchTerm`, `sortKey`, `sortOrder`, `activeFilters`, `visibleColumns`, `pageSize`.

Event handlers (all trigger a re-fetch, most reset to page 1):
- `onSearch(value)` — Updates `searchTerm`, debounced refresh.
- `onSort({ key, order })` — Replaces sort, refresh.
- `onFilterChange(key, values)` — Merges into `activeFilters`; empty array removes the key.
- `onPageChange(page)` — Refresh at `page`.
- `onPageSizeChange(size)` — Updates `pageSize`, refresh page 1.
- `refresh(page = 1)` — Explicit re-fetch using current state.
- `loadMore()` — Adds the next page after the rows already loaded (the board view uses it to show every row). Does nothing on the last page; a refresh started meanwhile drops the page.

### Request params

`buildParams(page)` assembles the query sent to `fetchCollection`:

| Key | Source |
|-----|--------|
| `_limit` | `pageSize` |
| `_page` | caller-supplied `page` |
| `_search` | `searchTerm` (only when non-empty) |
| `_order` | `{ [sortKey]: sortOrder }` (only when `sortKey` is set) |
| `{filterKey}` | `activeFilters[filterKey]` — scalar when the array has one value, array otherwise |
| `_extend` | `extend` resolved to non-empty strings, set **before** `fixedFilters` so an explicit `_extend` there still wins. Omitted entirely when empty |
| `{fixedKey}` | `fixedFilters` resolved last (skipping `undefined`/`null`/`''`), so it overrides any colliding `activeFilters` entry |

### Sidebar wiring

When `sidebarState` is provided, on mount the composable writes:
`active`, `schema`, `searchValue`, `activeFilters`, `onSearch`, `onColumnsChange`, `onFilterChange`.
It also installs a `watch` on `objectStore.facets[objectType]` that pushes facet data into `sidebarState.facetData`. On unmount these are cleared.

## Signature — legacy API

```js
const {
  searchTerm, filters, sortKey, sortOrder, currentPage, pageSize,
  onSearchInput, toggleSort, setFilter, clearAllFilters, goToPage,
  fetch, buildFetchParams,
} = useListView({
  objectType: 'client',
  fetchFn: (type, params) => objectStore.fetchCollection(type, params),
  debounceMs: 300,
  pageSize: 20,
  defaultSort: { key: 'name', order: 'asc' },
})
```

The legacy form mirrors the same state shape but exposes lower-level helpers (`toggleSort`, `clearAllFilters`, `setFilter`) and lets the caller supply `fetchFn`. Use it only when you can't adopt the object store yet.

## Related

- [CnIndexPage](../../components/cn-index-page.md) — Primary consumer; its props/events match this composable's return value.
- [useObjectStore](../../store/object-store.md) — Backing store for the object-store API.

## Reading the search before it is sent

`options.standDown()` is a getter; while it answers true, `refresh()` sends no request. CnIndexPage uses it so a page that names a register and schema does not fetch its objects while a tab that reads its own endpoint is active.

`options.searchInterpreter(term)` reads a typed search before a fetch, once per term (answers in flight are shared). Its answer `{ search?, filters?, note? }` decides what is sent: `search` replaces `_search` (nothing is sent when it is empty), `filters` are added to the query, and `note` is exposed as `searchNote`. A `null` answer or a throw sends the term as typed. CnIndexPage wires it from `searchHandler` (a registry handler, manifest `config.searchHandler`).

