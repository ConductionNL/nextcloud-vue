# The links widget badge size is configurable

## Why
Board kvk/LpStart draws the "nieuw" pill on the Werkinstructies text cards 18px tall (12px bold text, no vertical
padding, 9px radius). The badge has fixed `2px 8px` padding and 10px radius, so compdiff measures it 22px tall (h 18 vs
22, FLAG spacing, report reports/kvk/20261201-1759).

## What changes
- CSS variables with today's values as defaults: `--cn-links-widget-badge-padding` (2px 8px),
  `--cn-links-widget-badge-radius` (10px), `--cn-links-widget-badge-line-height` (inherited).

Neutral: without the variables the badge renders exactly as before.
