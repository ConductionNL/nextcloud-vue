# Links widget tiles: align the content to the top, colour the label

## Why
compdiff kvk-LpStart 20261202-2158: every "Snel naar" tile draws its icon 29.5px below the tile's top (board 19px):
tile content is centred, so a row taller than the content pushes the icon down. The label takes the theme's link colour
(the board draws it in the main text colour) and there is no variable for it.

## What changes
- `.cn-links-widget__link--tile`: `justify-content: var(--cn-links-widget-tile-justify, center)`.
- `.cn-links-widget__link--tile .cn-links-widget__label`: `color: var(--cn-links-widget-tile-label-color, inherit)`.

Both default to today's rendering; a placement sets them through `styleConfig.cssVars`.
