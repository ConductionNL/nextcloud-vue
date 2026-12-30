# folderRowsInFlight

The rows of a register/schema list that are already on their way, so a second reader on the same page takes them instead of sending its own request. Pairs with [`shareFolderRows`](./share-folder-rows.md).

`CnIndexPage` uses it for a `folderSidebar.source: "register"` pane: when the app already reads the same register and schema (for example to label a column), the pane lists those rows. The pane records its own read with `shareFolderRows` too, so an app that asks later in the same moment can take the pane's rows.

## Import

```js
import { folderRowsInFlight } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function folderRowsInFlight(register: string | number, schema: string | number): Promise<object[] | null> | undefined
```

Returns `undefined` when no read of that list is out, else a promise of a copy of the rows, or of `null` when that read failed or answered no list (read your own way then).

Nothing is kept once the read settles: rows are only shared while the request runs, never reused after they arrived, because a settled answer may predate a write. The key is the register and schema exactly as given, so a slug and a numeric id are different lists.
