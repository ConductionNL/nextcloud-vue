---
sidebar_position: 20
---

# useSessionSourcePick

The register and schema a reader picked earlier in this browser session, so the next register and schema picker page starts from it.

[`CnIndexSourcePage`](../../components/cn-index-source-page.md) reads the pick when its address names no register or schema, and writes every pick it sees. An app page that is not a `CnIndexSourcePage` (for example a data quality view with its own picker) uses the same helpers to share the pick in both directions.

Session storage that is unavailable or throws reads as "no pick", and a write is dropped, so no page fails for lack of it.

## Signature

```js
import {
  readSessionSourcePick,
  writeSessionSourcePick,
  useSessionSourcePick,
} from '@conduction/nextcloud-vue'

const pick = readSessionSourcePick() // { register: 'r1', schema: 's1' }, or empty strings
writeSessionSourcePick({ register: 'r1', schema: 's1' })
```

## Return Value

| Export | Description |
|-----|-------------|
| [`readSessionSourcePick()`](../read-session-source-pick.md) | Returns `{ register, schema }`. Both are empty strings when nothing was picked, the stored value is malformed, or storage is unavailable. A schema without a register reads as empty. |
| [`writeSessionSourcePick({ register, schema })`](../write-session-source-pick.md) | Remembers the pick for the rest of the session. A blank `register` forgets the pick. A blank `schema` keeps the register alone. |
| `useSessionSourcePick()` | Returns `{ read, write }`, the two functions above, for composition in a component. |

## Usage

```js
import { readSessionSourcePick, writeSessionSourcePick } from '@conduction/nextcloud-vue'

// On your own picker page: start from the pick, and remember a new one.
const { register, schema } = readSessionSourcePick()
writeSessionSourcePick({ register: 'catalogue', schema: 'publication' })
```
