# The next-action colour also holds under the board look

## Why
`--cn-next-action-color` (#2691) never reaches the bordered `nextAction` button on a board-look page. The board look's link-button rule `.cn-look-board a.button-vue:not(.cn-look-nextcloud *):not(.vue-crumb *)` (specificity 0,4,1) outranks the cell renderer's scoped rule (0,3,0) and paints the button `var(--color-main-text)`, which a theme may redefine on tertiary buttons (thematiq's KvK set: petrol #00526e). Measured on kvk/LpTeamLead: the Actie labels draw rgb(0,82,110) instead of the board's #343434.

## What changes
- Under the board look, a bordered `nextAction` link button takes its colour, and the nldesign link variables the board rule hands the theme, from `var(--cn-next-action-color, var(--color-main-text))`.
- Unset, the value is `var(--color-main-text)`, exactly what the board rule gives today: Zuiddrecht, La Frankendesk and every other page draw as before. Outside the board look nothing changes.
