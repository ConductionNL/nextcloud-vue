# bottomSpot

The bottom spot for a card of `size`: column 1 under the lowest widget, with `afterId`, the widget it comes after, for
"Bottom, after \<widget>". Part of `src/utils/widgetPlacement.js`.

```js
import { bottomSpot } from '@conduction/nextcloud-vue'

bottomSpot({ w: 4, h: 3 }, placements, 12) // { x: 0, y: 4, w: 4, h: 3, afterId: 'b' }
```

## Parameters

- `size`, `placements`, `columns`: the card's size, the host's placements and the grid's column count.
