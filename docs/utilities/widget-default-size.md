# widgetDefaultSize

The size in cells a new placement of a registered type takes: the entry's `defaultSize`
(`{gridWidth, gridHeight}`) as `{w, h}`, or 4 by 3 when it declares none.

```js
import { widgetDefaultSize } from '@conduction/nextcloud-vue'

widgetDefaultSize('markdown') // { w: 12, h: 2 }
```
