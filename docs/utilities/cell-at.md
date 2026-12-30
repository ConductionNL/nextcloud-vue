# cellAt

The cell under the pointer for a card of `size`, kept inside the columns, from the grid's bounding box and row height.
`CnWidgetDropOutline` uses it during a drag. Part of `src/utils/widgetPlacement.js`.

```js
import { cellAt } from '@conduction/nextcloud-vue'

cellAt(event, grid.getBoundingClientRect(), 12, { w: 4, h: 2 }, 80) // { x: 6, y: 2 }
```

## Parameters

- `pointer`, `gridBox`, `columns`, `size`, `rowHeight` (pixels, default 80).
