---
sidebar_position: 15
---

# CnFilesPage

A file-browser / document page. v1 lists the contents of `folder` in a simple `CnDataTable` (consumer-supplied data) plus an "Open in Files" button that deep-links to the Nextcloud Files app.

Mounted automatically by `CnPageRenderer` when a manifest page declares `type: "files"`. Honours `headerComponent`, `actionsComponent`, and a fully-replaceable `#files-view` slot for consumers wanting the full NC Files file-picker UX.

**Wraps**: `CnDataTable`, `CnPageHeader`, `NcButton`, `NcEmptyContent`, `NcLoadingIcon`.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `title` | String | `'Files'` | Page title |
| `description` | String | `''` | Subtitle shown under the title when `showTitle` is set |
| `showTitle` | Boolean | `false` | Whether to render the inline `CnPageHeader` |
| `icon` | String | `''` | MDI icon name |
| `folder` | String | **required** | Folder path within the user's Nextcloud filesystem |
| `allowedTypes` | `Array<String>` | `[]` | MIME-type filter. Literal (`'application/pdf'`) or wildcard (`'image/*'`). |
| `files` | `Array<Object>` | `[]` | Pre-loaded file listing from the consumer (each: `{ name, path, size, mtime, mime }`) |
| `loading` | Boolean | `false` | Whether a fetch is in progress |
| `error` | Error\|String\|Object | `null` | Truthy → error state |
| `emptyText` | String | `'No files in this folder'` | Empty-state text |
| `errorText` | String | `'Could not load folder contents'` | Error-state text |
| `openInFilesLabel` | String | `'Open in Files'` | Button label |
| `onRefresh` | Function | `null` | Optional refresh callback wired into the slot scope and the public `refresh()` method |
| `source` | `{ url, params? }`\|null | `null` | Where the page reads its rows itself. `url` is app-relative; `params` go as the query. The answer is a list or `{ results: [...] }`. When set, `files` and `allowedTypes` are not used and rows are keyed on `id`. `refresh()` reads it again. |
| `columns` | `Array<Object>` | `[]` | Column definitions as `CnDataTable` takes them. Empty → the folder columns (name, size, modified, type). |
| `rowActions` | `Array<Object>` | `[]` | Actions on each row: `{ id, label, url, method?, when? }`. `url` takes `{id}`; `method` defaults to `post`; `when` shows the action only on rows whose fields equal the given values. After an action the page reads `source` again. An action with `show: '<field>'` instead of `url` opens that field of the row in a dialog (for example a "View error"). An action with `dialog: '<name>'` opens the `kind: 'modal'` registry entry of that name through CnAppRoot, with the row as the prop named by `dialogProp` (default `row`). `whenPresent: ['<field>']` shows the action only on rows where those fields are filled. |
| `filters` | `Array<Object>` | `[]` | With a `source`: filters drawn above the table, as `CnFilterBar` takes them (without `value`). A chosen value goes to the source as the query parameter named by the filter's `key`. |
| `searchParam` | String | `''` | With a `source`: the query parameter the search text is sent as, for example `search`. Empty draws no search field. |

## Events

| Event | Payload | Description |
|-------|---------|-------------|
| `action-done` | `{ action, row }` | A row action succeeded |
| `action-failed` | `{ action, row, error }` | A row action failed; the row stays as it was |

## Slots

| Slot | Scope | Description |
|------|-------|-------------|
| `header` | `{ title, description, icon }` | Replaces the default `CnPageHeader` |
| `actions` | — | Right-aligned actions; defaults to the "Open in Files" button. Filled by `pages[].actionsComponent` when set. |
| `files-view` | `{ folder, allowedTypes, files, loading, error, refresh }` | Replaces the entire default listing — the bridge to the full NC Files view or a consumer-supplied WebDAV component |
| `empty` | — | Replaces the empty-state |
| `error` | `{ error }` | Replaces the error state |

## Manifest configuration

```jsonc
{
  "id": "files-browser",
  "route": "/files",
  "type": "files",
  "title": "myapp.files.title",
  "config": {
    "folder": "/myapp/uploads",
    "allowedTypes": ["application/pdf", "image/*"]
  }
}
```

### A page that reads its own rows

A page can list records the app serves, such as extracted files, with a retry on the failed ones:

```jsonc
{
  "id": "files",
  "route": "/files",
  "type": "files",
  "title": "Files",
  "config": {
    "folder": "/",
    "source": { "url": "/apps/myapp/api/v1/files", "params": { "limit": 20 } },
    "columns": [
      { "key": "fileName", "label": "File name" },
      { "key": "status", "label": "Status" }
    ],
    "searchParam": "search",
    "filters": [
      { "key": "status", "label": "Status", "type": "select", "options": [{ "value": "failed", "label": "Failed" }] }
    ],
    "rowActions": [
      { "id": "retry", "label": "Retry", "url": "/apps/myapp/api/v1/files/{id}/extract", "when": { "status": "failed" } },
      { "id": "view-error", "label": "View error", "show": "error", "when": { "status": "failed" } }
    ]
  }
}
```

## Custom-fallback notes

- **No bundled WebDAV client.** The component does NOT fetch the folder listing on its own — it expects either a consumer-supplied `files` prop, or a `#files-view` slot that brings its own data fetch (e.g. via the consumer's existing `filesPlugin`). When neither is set, the empty-state renders. With `source` set, the component does fetch: it reads its rows from that URL itself (see "A page that reads its own rows"); the folder listing still has no fetch of its own. This keeps `@conduction/nextcloud-vue` zero-dep on `webdav`.
- **No upload, no rename, no delete.** v1 ships a read-only listing. Use the "Open in Files" button (links to `/apps/files/files?dir={folder}`) for the full UX, or fill the `#files-view` slot with a custom file picker (e.g. wrapping `OC.dialogs.filepicker`).
- **`allowedTypes` only filters the default listing.** Custom `#files-view` implementations are responsible for honouring the prop themselves; the slot scope exposes the array for that purpose.
- **The "Open in Files" button uses `/apps/files/files?dir={dir}`** — the URL shape is stable on Nextcloud 26+. Older releases need a custom `#actions` slot.
- **Future integration with `pluggable-integration-registry`**: per design.md Q4, once the `files` provider ships in OpenRegister, this component will gain a built-in fetcher that talks to that registry. Until then, consumers carry the fetch responsibility.
