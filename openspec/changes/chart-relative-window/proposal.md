# Proposal: chart-relative-window

## Why

The commercial dashboard template in Launchpad (board conduction/LpCommercial, launchpad#4659) shows the forecast per
month, invoiced plus weighted pipeline, for the coming months. A bucketed chart takes its window from the dashboard's
date chip or a fixed `staticRange`. Neither can say "the next six months": the chip's presets look back, and a fixed
range goes stale the month after it is written.

## What changes

- `dataSource.bucket.relativeWindow: { unit, count, offset? }` on `CnChartWidget`: `count` whole days, weeks (ISO,
  Monday first), months or years from the unit that holds today, moved by `offset` units.
- A chart with a relative window does not follow the date chip, and a chip change does not refetch it.
- A malformed window is ignored, and the chart falls back to the chip and `staticRange` as before.
- Without the key a chart is as before.

The option is generic: no app is named in the library. Launchpad's `commercieel` template uses it in its own PR.

## Impact

- `src/components/CnChartWidget/relativeWindow.js` (new), `CnChartWidget.vue` (`fetchTimeBucket`, `bucketKey`, the
  `dataSource` JSDoc), `docs/components/cn-chart-widget.md`.
- Tests: `tests/components/CnChartWidgetRelativeWindow.spec.js`.
