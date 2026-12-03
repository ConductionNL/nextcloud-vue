# Proposal: people-presence-in-header

## Why
Board kvk/LpTeamLead shows "9 van 11 aanwezig" in the header row of "Team vandaag", right of the title. CnPeopleWidget
draws the presence line over the list, so the first list row starts 10px lower and the line sits 250px in from the left
(compdiff gapBelowTitle 11.6 vs 22, firstRowInsetLeft 272 vs 23).

## What changes
- `content.presenceSummaryPlacement: 'header'`: the widget does not draw the presence line and emits it as
  `header` `{ note }` (the event CnMapWidget already uses for a header note). Any other value, or none, keeps the line
  over the list. A host (launchpad) shows the note right of the card title.
