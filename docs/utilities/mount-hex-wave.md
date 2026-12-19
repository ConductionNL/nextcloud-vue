# mountHexWave

The framework-free core of [CnHexWaveBackground](../components/cn-hex-wave-background.md). It draws the hex grid with a heartbeat into an element and keeps it in step with the element's size.

```js
import { mountHexWave } from '@conduction/nextcloud-vue/src/utils/hexWave.js'
import '@conduction/nextcloud-vue/src/css/hex-wave.css'

const wave = mountHexWave(document.querySelector('.login-ground'), {
  originX: '30%',
  originY: 240,
  emblem: '/apps/thematiq/img/emblem-wit.svg',
})
// later
wave.update({ enabled: false })
wave.destroy()
```

## Options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `cell` | `number` | `38` | Circumradius of one cell, in px. |
| `originX` | `number \| string` | `'50%'` | Origin across: px, or a percentage of the width. |
| `originY` | `number \| string` | `'50%'` | Origin down: px, or a percentage of the height. |
| `emblem` | `string` | `''` | URL of an image in the origin cell. |
| `enabled` | `boolean` | `true` | `false` shows the static grid. |
| `fadeRadius` | `number` | none | Px from the origin over which the pulse fades out; empty reads `--cn-hex-wave-fade-radius` from the host, without that no fade. |

## Returns

`{ element, update(options), destroy() }`. `update` merges new options and redraws; `destroy` removes the grid and its listeners.

The host must be positioned (`relative` or `absolute`). Colours and rhythm come from the `--cn-hex-wave-*` custom properties listed on the component page. It pauses while the tab is hidden and is static under `prefers-reduced-motion`.
