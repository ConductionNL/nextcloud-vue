A honeycomb behind a surface, with fronts of light that beat out from one origin cell. The parent needs `position: relative`.

```vue
<div style="position: relative; height: 320px; background: #21468b; overflow: hidden">
  <CnHexWaveBackground origin-x="25%" origin-y="50%" />
</div>
```

Static, as under `prefers-reduced-motion`:

```vue
<div style="position: relative; height: 200px; background: #21468b; overflow: hidden">
  <CnHexWaveBackground :enabled="false" />
</div>
```

With the organisation's white `emblem` in the origin cell:

```vue
<div style="position: relative; height: 240px; background: #21468b; overflow: hidden">
  <CnHexWaveBackground origin-x="20%" origin-y="40%" emblem="https://example.org/emblem-wit.svg" />
</div>
```

Fading out with distance: `fade-radius` (px) makes the pulse weaker further from the origin and gone at the radius. Without it the page's `--cn-hex-wave-fade-radius` applies, and without that the wave does not fade.

```vue
<div style="position: relative; height: 320px; background: #21468b; overflow: hidden">
  <CnHexWaveBackground origin-x="20%" origin-y="50%" :fade-radius="560" />
</div>
```
