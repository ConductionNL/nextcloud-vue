# dashboard-grid Delta: dashboard-shown-card-under-grown-cells

**Status**: proposed
**Scope**: nextcloud-vue
**OpenSpec changes**:

- [dashboard-shown-card-under-grown-cells](../../)

## Purpose

A card that comes back, or is moved down, by a layout change never lands inside a size-to-content cell that grew.

## ADDED Requirements

### Requirement: A card the layout brings back stands under the cards above it

When a layout change adds a card the grid does not hold yet (for example a widget whose `visibleWhen` became true),
CnDashboardGrid SHALL add it at its authored row, or at the first row under the cards before it in the same columns
as the grid holds them when that row is lower (a size-to-content cell counts with the height its content gave it).
A card the layout moves DOWN SHALL stop under those cards in the same way; with nothing in the way it SHALL go where
the layout puts it. The cards above SHALL keep their rows. On a reflowed grid the cards SHALL be added as before.

#### Scenario: the forecast comes back under a grown quarterly overview

- GIVEN a size-to-content quarterly overview on row 5 authored 3 rows tall that its content grew to 7 rows
- WHEN the layout brings back the forecast authored on row 8 under it
- THEN the forecast is added on row 12 and the quarterly overview stays on row 5

#### Scenario: a card brought back with nothing in the way keeps its row

- GIVEN a quarterly overview on row 5 holding its authored 3 rows
- WHEN the layout brings back the forecast authored on row 8
- THEN the forecast is added on row 8

#### Scenario: a card moved down stops under a grown cell

- GIVEN a size-to-content quarterly overview on row 5 grown to 7 rows and a schedule on row 8 below it
- WHEN the layout moves the schedule to row 10
- THEN the schedule moves to row 12

#### Scenario: a card the compaction lifted makes room for the cards brought back above it

- GIVEN the forecast hidden, and the schedule authored on row 10 standing on row 12 under a quarterly overview grown to
  7 rows
- WHEN the layout brings back the forecast authored on row 8, 2 rows tall, and returns the schedule to row 10
- THEN the forecast is added on row 12 and the schedule moves to row 14, under it, before the forecast is added

### Requirement: The cards keep their row order after a change

After a layout change and after each round of cells measured to their content, CnDashboardGrid SHALL place every card
on its layout row, or under the cards of earlier layout rows in its columns with the heights those cards have now
when they reach lower, keeping each card's height and column. Moves down SHALL be made bottom-most first, then moves
up top-most first, in one batch, and SHALL NOT emit `layout-change`. A page whose cards already stand so SHALL see no
move. Edit mode, a reflowed or filling grid and a layout with `clear` rows SHALL be left as they are.

#### Scenario: the schedule stays under the forecast on a year change

- GIVEN the supervision plan switched back to a year with a forecast, the categories card growing after the forecast
  and the schedule were placed, so GridStack pushed the schedule above the forecast
- WHEN the cells are measured
- THEN the quarterly overview and the risk rows stand under the categories, the forecast and the capacity proposal
  under them, and the schedule under those

#### Scenario: a gap a shrunk card left is closed

- GIVEN the categories card shrinking from 5 rows to 2 for a year without a plan
- WHEN the cells are measured
- THEN the cards under it move up to their layout rows, or under the cards above them
