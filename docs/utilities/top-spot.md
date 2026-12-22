# topSpot

The top spot for a card of `size`: column 1, row 1; the page shifts down (`shiftedDownBy`). Part of `src/utils/widgetPlacement.js`.

```js
import { topSpot } from '@conduction/nextcloud-vue'

topSpot({ w: 4, h: 3 }, 12) // { x: 0, y: 0, w: 4, h: 3 }
```

## Parameters

- `size`, `columns`: the card's size and the grid's column count.
