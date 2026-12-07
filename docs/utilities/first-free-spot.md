# firstFreeSpot

The first spot where a card of `size` fits without covering another widget, rows from the top and columns from the
left (REQ-SWG-004). `CnWidgetPicker` places Add widget and a double click there.

```js
import { firstFreeSpot } from '@conduction/nextcloud-vue'

firstFreeSpot({ w: 4, h: 3 }, placements, 12) // { x: 6, y: 2, w: 4, h: 3 }
```

Hidden and nested placements are ignored. Part of `src/utils/widgetPlacement.js`.
