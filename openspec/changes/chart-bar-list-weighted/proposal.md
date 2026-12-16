# A bar list can draw a weighted second bar

## Why

The commercial dashboard (board conduction/LpCommercial, "Pijplijn per fase")
draws the pipeline per stage as a bar list, and inside each bar the stage's
value weighted by its win chance (10, 30, 50, 90 %). A bar list draws one bar
per row today.

## What changes

- `barListWeighted` (Object, default null) on `CnChartWidget`:
  `{ factors?, factorsPath?, percent?, label? }`. Each row whose key (group key,
  else label) has a factor gets a second, solid bar over the first, on the same
  scale, and its weighted value after the row's value; the first bar fades.
  `factors` is a map or a list of `{ key|id|name|title, probability|factor }`
  (a pipeline's `stages[]`); `factorsPath` reads it from the endpoint answer.
  With `percent` (default) 30 means 30 %.
- `barListWeighted` passes through `CnDashboardPage`'s chart options.

Generic: any bar list of an amount and its expected part (pipeline by win
chance, budget by certainty) can use it. Without it the bar list is unchanged.
