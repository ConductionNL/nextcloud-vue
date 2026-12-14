# outlineLine

The line under a drop outline: "Column 7, row 3 · 4 wide, 3 high · nothing shifts", or "widgets below move down" when the
cells are taken (REQ-SWG-007). Part of `src/utils/widgetPlacement.js`.

```js
import { outlineLine } from '@conduction/nextcloud-vue'

outlineLine({ x: 6, y: 2, w: 4, h: 3 }, false)
```
