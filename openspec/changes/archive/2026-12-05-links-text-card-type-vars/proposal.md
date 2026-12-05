# CnLinksWidget text-card: line height and label colour as CSS variables

## Why
Board kvk/LpStart draws "Werkinstructies" as four compact text cards (about 78px each) with dark titles. The
text-card layout inherits the page line height (1.5 in Nextcloud), so each card is about 10px taller and the fourth
card is cut off, and a theme that colours every link (nldesign) turns the label blue.

## What changes
Two CSS variables on the `text-card` layout, both defaulting to today's look:
- `--cn-links-widget-text-card-line-height` (default `inherit`) on the label and its description;
- `--cn-links-widget-text-card-label-color` (default `inherit`, the link colour) on the label.
A placement sets them through `styleConfig.cssVars` (the `--cn-*` namespace CnWidgetWrapper passes on).
