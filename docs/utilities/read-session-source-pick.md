---
sidebar_position: 40
---

# readSessionSourcePick

Returns the register and schema picked earlier in this browser session. Part of [`useSessionSourcePick`](./composables/use-session-source-pick.md).

```js
import { readSessionSourcePick } from '@conduction/nextcloud-vue'

const { register, schema } = readSessionSourcePick()
```

Both values are empty strings when nothing was picked, the stored value is malformed, or session storage is unavailable. A schema without a register reads as empty.
