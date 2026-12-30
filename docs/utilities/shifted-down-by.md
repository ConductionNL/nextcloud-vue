# shiftedDownBy

The room the top spot needs: every visible top-level widget moves down by the new widget's height, so the order of the
rows stays. Returns `[{ id, gridY }]`. Use it when `makeRoom` is `'all'`. Part of `src/utils/widgetPlacement.js`.

```js
import { shiftedDownBy } from '@conduction/nextcloud-vue'

shiftedDownBy({ h: 3 }, placements)
```
