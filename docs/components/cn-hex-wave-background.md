import GeneratedRef from './_generated/CnHexWaveBackground.md'

# CnHexWaveBackground

A honeycomb of pointy-top hexes behind a surface, with soft fronts of light that beat out from one origin cell: a strong pulse, a softer one, then rest. The origin cell can hold the organisation's emblem. Use it behind a sign-in page or a welcome banner.

```vue
<div style="position: relative; overflow: hidden; background: #21468b">
  <CnHexWaveBackground origin-x="25%" origin-y="50%" :emblem="emblemUrl" />
  <h2>Goedemorgen</h2>
</div>
```

The component fills its nearest positioned ancestor. Give the parent `position: relative`, and `overflow: hidden` when it should clip.

## Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `cell` | `number` | `38` | Circumradius of one cell, in px. |
| `originX` | `number \| string` | `'50%'` | Origin across: px from the left, or a percentage of the width. |
| `originY` | `number \| string` | `'50%'` | Origin down: px from the top, or a percentage of the height. |
| `emblem` | `string` | `''` | URL of an image drawn in the origin cell. Empty leaves the cell open. |
| `enabled` | `boolean` | `true` | `false` shows the static grid. |
| `fadeRadius` | `number` | `null` | Px from the origin over which the pulse fades out. `null` reads `--cn-hex-wave-fade-radius`; without that the wave does not fade. |

## Custom properties

| Property | Meaning | Fallback |
|----------|---------|----------|
| `--cn-hex-wave-light` | The light of a front. | `#dce3f0` |
| `--cn-hex-wave-line` | The lines between cells. | `#1b3a75` |
| `--cn-hex-wave-peak` | Fill opacity at the strongest pulse. | `0.14` |
| `--cn-hex-wave-speed` | How fast a front travels, px per second (unitless). | `700` |
| `--cn-hex-wave-period` | One beat. | `1s` |
| `--cn-hex-wave-gap` | Line width between cells. | `1.5px` |
| `--cn-hex-wave-fade-radius` | Px from the origin (unitless) over which the pulse fades out: each stage of the beat is multiplied by 1 - smoothstep(d / R). The lines do not fade. Set it on the host, not on `.cn-hw`. | unset: no fade |

A theming app maps its own tokens onto these. The fallbacks are the approved Conduction design (`conduction/SignInAnimated`), where white text keeps AA contrast on every frame.

## Motion and speed

- `prefers-reduced-motion: reduce` shows the static grid, with a faint glow in the origin cell.
- The animation pauses while the tab is hidden.
- It is CSS keyframes on one SVG; the only script lays out the grid once and again when the host changes size.

## Without Vue

A page without Vue, such as a PHP login template, uses the same source: [`mountHexWave`](../utilities/mount-hex-wave.md) with `src/css/hex-wave.css`.

## Accessibility

The grid is decoration: `aria-hidden`, no pointer events. Keep text on it at AA contrast against the brightest frame.

## Reference

<GeneratedRef />
