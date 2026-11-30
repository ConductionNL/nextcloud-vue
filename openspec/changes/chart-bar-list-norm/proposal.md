# A bar list can show a norm

## Why

A team lead's start page (a launchpad board) draws "Doorlooptijd per zaaktype":
the average lead time per case type as a bar list, against a norm of 5 working
days. A case type over the norm is drawn in the warning colour. The bar list
cannot mark a norm today: `referenceLines` only reach the ApexCharts types.
The lead time endpoints of the fleet report working hours, while the board
speaks in working days.

## What changes

- `barNorm` (Object, default null) on `CnChartWidget`:
  `{ value?, valuePath?, direction?: 'above'|'below', tone?: 'warning'|'error' }`.
  A row past the norm draws its bar and value in the tone colour; each track
  gets a thin mark where the norm lies. `valuePath` reads the norm from the
  endpoint answer, as `referenceLines[].valuePath` does. The track's full
  value includes the norm, so the mark always lies on the track.
- `endpointSource.series[].scale` (Number): each value of that series is
  multiplied by it (0.125 turns working hours into working days).
- `barNorm` passes through `CnDashboardPage`'s chart options.

Generic: any bar list of a measure against a target (lead time, budget use,
queue length) can use it. Nothing is specific to one organisation.

The default bar list is unchanged.
