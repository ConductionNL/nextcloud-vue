# An object list follows writes to its own register and schema

## Why
Ruben, 23 Dec 2026, launchpad Vandaag board: a task ticked in one widget stays in every other widget that shows it
until a page reload. `CnObjectListWidget` already announces each of its writes on `cn:objects-changed`
(`dispatchObjectsChanged`), but it listens only to the page-wide `cn:page:refresh`, so a second list of the same schema
(a task list beside a ticket list of the same register, or two task lists) keeps its old rows.

## What changes
- `CnObjectListWidget` listens on `cn:objects-changed` and reads its rows again when the change names its register and
  schema (a part the change leaves out matches, as `dispatchObjectsChanged` documents). It skips its own
  announcements (it already shows its write), a read in flight and rows handed in through `presetRows`. It stops
  listening on unmount.
- Its writes go through one `announceChanged` method, which marks the announcement as its own.
- `CnStatsBlockWidget` (its `dataSource` and each entry) and `CnStatWidget` (its `source`; the endpoint path keeps its
  own refresh) recount on the same event, so a count beside a list follows the list. Shared helpers
  `changeConcerns` and `followObjectChanges` in `utils/objectSignals.js` (internal, not exported from the barrel).
- The launchpad side (today-first hero, attention feed, cached tile counts) is launchpad's change
  `widget-subscriptions` (launchpad#4631).

No prop, event or slot changes.

Refs: widget-subscriptions-1223 (pool lane), launchpad#4631.
