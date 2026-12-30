# CnLinksWidget text-card: description line height as a CSS variable

## Why
Board kvk/LpStart draws "Werkinstructies" as text cards of 80px: a 15px title and a two-line 13px description at the
normal line height. The description carries its own `line-height: 1.4` (the generic `.cn-links-widget__description`
rule), so `--cn-links-widget-text-card-line-height` does not reach it and each card is 86.4px, 6.4px taller.

## What changes
One CSS variable on the `text-card` layout's description, defaulting to today's 1.4:
`--cn-links-widget-text-card-description-line-height`. A placement sets it through `styleConfig.cssVars`.
Nothing changes for a placement that does not set it.
