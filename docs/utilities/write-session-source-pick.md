---
sidebar_position: 41
---

# writeSessionSourcePick

Remembers a register and schema for the rest of this browser session, so the next [`CnIndexSourcePage`](../components/cn-index-source-page.md) starts from it. Part of [`useSessionSourcePick`](./composables/use-session-source-pick.md).

```js
import { writeSessionSourcePick } from '@conduction/nextcloud-vue'

writeSessionSourcePick({ register: 'catalogue', schema: 'publication' })
```

A blank `register` forgets the pick. A blank `schema` keeps the register alone. When session storage is unavailable the call does nothing.
