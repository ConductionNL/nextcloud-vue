# Proposal: supervision-plan-board-gaps

## Why

Dossiq's supervision plan page (board DqSupervisionPlan) still differs from its board in three places that the library
decides: the year is a card of its own above the figures, where the board carries only the year in the title; the
"Categorieën en capaciteit instellen" link is a header button, where the board ends the description line with it; and a
category's bar stands under the row, where the board draws it between the category's name and its figure, with the
cancelled and still-to-do line under the bar.

## What changes

- A year page filter (`type: "year"`) takes `ahead: n`: the n coming years are offered above the current one, and the
  filter still starts on the current year. A select on the description line then replaces the year card.
- A dashboard header action with `placement: "description"` ends the description line as a link, after a middle dot,
  instead of drawing as a header button. Off the header actions' viewport it is an Actions menu item like the others.
- A record list `bar` takes `placement: "middle"`: in the `rows` presentation the bar and the meta line stand between the
  title and the trailing figure.

All three are opt-in; without the new keys nothing changes.
