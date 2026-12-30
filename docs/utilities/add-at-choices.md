# addAtChoices

The Add at… menu of a `CnWidgetPicker` card (REQ-SWG-008): First free spot, Top, Bottom and Choose column and row,
each with its spot `{x, y, w, h, makeRoom}` and the spot in the label, so a screen reader reads where it goes.

```js
import { addAtChoices } from '@conduction/nextcloud-vue'

const { heading, choices } = addAtChoices({ title: 'Kop', size: { w: 4, h: 3 }, placements, columns: 12, titleOf: (p) => p.title })
```

Part of `src/utils/widgetPlacement.js`; coordinates are 0-based cells, labels 1-based. `makeRoom` is `false`, or
`'all'` for Top (every widget shifts down, see `shiftedDownBy`).

## Parameters

- `input`: `{ title, size, placements, columns, titleOf }`.
