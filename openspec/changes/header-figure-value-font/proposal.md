# Proposal: header-figure-value-font

## Why
Board kvk/LpTeamLead draws the header figure numbers in the heading typeface at line-height 1.2
(`<strong class="k-h">`: Ciutadella, 28px). CnHeaderWidget draws them in the body font at 1.1, so every
tile flags `header.fontFamily` and `header.lineHeight` (compdiff kvk 20261203-0634, four tiles, 2px short each).
No option exists to change either.

## What changes
Two generic CSS variables on CnHeaderWidget figures, defaults unchanged:
- `--cn-header-figure-value-font-family` sets the number's font family (default `inherit`, as today).
- `--cn-header-figure-value-line-height` sets the number's line-height, through a new
  `--cn-kpi-stacked-value-line-height` hook in kpi-card.css (default 1 stacked, 1.1 board look, as today).
A host sets them per placement (launchpad `styleConfig.cssVars`); nothing changes where they are unset.
