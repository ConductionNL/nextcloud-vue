# Gantt widget

## Why

Planninq's project and portfolio timelines are hand-built pages, because the
library has no view with bars and dependencies: the `dateAxis` view places
rows on a time scale but never reschedules, and the `roadmap` page shows
milestones only. Ruben decided on 29 Dec 2026 that every page becomes
manifest config over library widgets; this is one of the gaps that decision
found (nextcloud-vue#3773).

## What changes

- A new `CnGanttView` component: bars on a day, week or month scale, arrows
  for dependencies, groups that collapse to a summary bar, and bars that can
  be dragged or moved with the arrow keys when the chart is editable.
- A `gantt` view mode on `CnIndexPage`, configured by `config.gantt`. An
  editable chart PATCHes both dates on the row, or saves through a registered
  `moveHandler`, and a refused save puts the bar back.
- The v2 manifest schema types `config.gantt` on index pages.

## Impact

- planninq `ProjectTimeline` and `PortfolioTimeline` can become index pages
  with `viewModes: ["gantt"]` in their own stories.
- No existing view changes; `dateAxis` keeps never rescheduling.
