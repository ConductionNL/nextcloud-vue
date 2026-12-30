# shareFolderRows

Record a read of a register/schema list while it runs, so [`folderRowsInFlight`](./folder-rows-in-flight.md) can hand its rows to another reader on the same page.

## Import

```js
import { shareFolderRows } from '@conduction/nextcloud-vue'
```

## Signature

```ts
function shareFolderRows(register: string | number, schema: string | number, read: Promise<object[]>): void
```

| Name | Type | Description |
|------|------|-------------|
| `register` | `string \| number` | The register, as the other reader names it (a `folderSidebar` pane uses its `register` config). |
| `schema` | `string \| number` | The schema, the same way. |
| `read` | `Promise<object[]>` | The read, resolving to whole rows (with `@self`). |

The first read recorded for a list is the one shared; a later one for the same list is ignored until the first settles. The entry is dropped as soon as the read settles.

## Example

An app that reads the case types for a column's labels while the Cases page's folder pane lists the same case types:

```js
const read = store.fetchCollectionForOptions('caseType', { _limit: 500 })
shareFolderRows('dossiq', 'caseType', read)
```
