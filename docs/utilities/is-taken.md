# isTaken

Whether a widget at `spot` would take cells a visible top-level placement holds. Part of `src/utils/widgetPlacement.js`.

```js
import { isTaken } from '@conduction/nextcloud-vue'

isTaken({ x: 0, y: 0, w: 4, h: 3 }, placements) // true
```
