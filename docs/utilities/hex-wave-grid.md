# hexWaveGrid

Lays out the honeycomb used by [CnHexWaveBackground](../components/cn-hex-wave-background.md) and [mountHexWave](./mount-hex-wave.md). A pure function: no DOM.

```js
import { hexWaveGrid } from '@conduction/nextcloud-vue'

const { cells, points, width, height } = hexWaveGrid({ cell: 38, left: 400, right: 1200, up: 300, down: 600 })
```

Pointy-top hexes with circumradius `cell`. The origin sits at (`left`, `up`) in the returned box. Each cell carries `d`, its distance to the origin, which becomes its animation delay, so every front is a circle and never a hexagonal ring. The origin cell itself is left out: it holds the emblem.

Returns `{ cellWidth, cellHeight, width, height, points, cells: [{ x, y, d }] }`; `points` is the polygon of one cell around (0, 0).
