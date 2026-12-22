# Delta: dashboard-grid

## MODIFIED Requirements

### Requirement: The cards keep their row order after a change

After a layout change, after each round of cells measured to their content and after GridStack's own resize pass,
CnDashboardGrid SHALL place every card on its layout row, or under the cards of earlier layout rows in its columns
with the heights those cards have now when they reach lower, keeping each card's height and column. Moves down SHALL
be made bottom-most first, then moves up top-most first, in one batch, and SHALL NOT emit `layout-change`. A page
whose cards already stand so SHALL see no move. Edit mode, a reflowed or filling grid and a layout with `clear` rows
SHALL be left as they are.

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

#### Scenario: a resize does not lift cards into the room of hidden cards

- GIVEN a packing board whose case lists on row 13 are hidden, with the calendar authored on row 20 below them
- WHEN the grid's container gets narrower as the page's scrollbar appears, and GridStack resizes the grid
- THEN the calendar stays on its layout row; it does not rise into the room of the hidden lists and drop back later
