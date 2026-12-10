# A bar list can be drawn as a filter list, with its total

## Why

LpDemoDrilldown draws four bar lists that filter each other (Provincies,
Gemeenten, Status, Wijken). Each card shows a line "Totaal 50.000 meldingen"
over its rows, rows 32px tall with 150px labels and 18px bars, the chosen row
bold with a darker bar, and a caption under a rule at the card's foot. The
live bar list has no total line, 14px bars, 10px gaps and a ring around the
chosen row (REVIEW-LAUNCHPAD 67, round r5: Drilldown 6/14).

## What changes

- `barListFilter` (Boolean, default false): the filter-list look above.
- `barListTotal` (String, default ''): a line over the rows in the host's
  words with `{total}` for the bold sum. With `groupBy.limit` the request goes
  without the limit and the list is cut after the read, so the sum still
  covers every group (Gemeenten: ten rows, "Totaal 4.231").
- Both pass through `CnDashboardPage`'s chart options.

The default bar list is unchanged.
