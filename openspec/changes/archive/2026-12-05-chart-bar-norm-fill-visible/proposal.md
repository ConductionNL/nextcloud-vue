# A bar past the norm stays visible on Nextcloud 34

## Why
Live check of launchpad's kvk team lead page (kvk/LpTeamLead, "Doorlooptijd per zaaktype", Nextcloud 34.0.6): the one
case type over the 5-day norm ("Inschrijving buitenlandse rechtspersoon", 6,5) drew its bar fill in rgb(255, 238, 197)
on the rgb(237, 237, 237) track, about 1.05:1, so the bar that matters most was the one you could not see. The fill
used `--color-warning` / `--color-error`, which Nextcloud 34 defines as pale BACKGROUND colours (#FFEEC5, #FFE7E7).
The element colours (`--color-element-warning`, `--color-element-error`) are the ones meant for a filled shape.

## What changes
- CnChartWidget bar list: a warning or error row fills its bar with `--color-element-warning` /
  `--color-element-error`, falling back to the old variables on a Nextcloud without them (same pattern as
  CnBannerWidget and CnWeekStripWidget). The value text keeps the `-text` colours.

No new option; every bar list with `barNorm` gets a visible over-norm bar.
