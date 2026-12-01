# The links widget can draw tiles

## Why
Board kvk/LpStart draws "Snel naar" as a row of eight tiles: a white card (1px border, 8px radius, 18px 12px 16px
padding) with a 30px icon centred over a centred 14px label, 12px apart. `card` puts the icon and label at the left of
a 12px padded card, so compdiff found no tile on the live page (missing card 141.5 x 108).

## What changes
- `content.linkLayout: 'tile'` on CnLinksWidget: the icon centred over the label, plain card, tiles of a row equally tall.
- CSS variables with defaults: `--cn-links-widget-tile-gap` (12px), `--cn-links-widget-tile-icon-size` (30px),
  `--cn-links-widget-tile-icon-color` and `--cn-links-widget-tile-hover-border` (both `--color-primary-element`).
- CnLinksWidgetForm offers "Tile" (nl "Tegel").

Neutral: every other layout and the default (`card`) are unchanged.
