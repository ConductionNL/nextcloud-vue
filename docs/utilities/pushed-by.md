# pushedBy

Makes room for a widget at `spot`: the widgets in the way, and those they push into, move down just far enough; the
rest keep their place. Returns `[{ id, gridY }]` for the widgets that move. Use it when a drop's `makeRoom` is `true`.
Part of `src/utils/widgetPlacement.js`.

```js
import { pushedBy } from '@conduction/nextcloud-vue'

pushedBy({ x: 0, y: 0, w: 4, h: 1 }, placements) // [{ id: 'a', gridY: 1 }]
```
