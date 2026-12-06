# Tasks: ref-labels-batched-per-tick

- [x] 1. `createRefLabelResolver` in `src/composables/useRefLabels.js`: one read per store and object type per tick, the union of the ids and fields of the calls made in it.
  - jest `tests/composables/useRefLabels.spec.js`.
- [x] 2. Count the requests of a dossiq case page live after the next raise (status label + colour: 2 -> 1).
  - 6 Dec 2026 (or-x5, same stack, dossiq locking 2.312.0-dev.23): a case with a status reads its status type once, `statusType?_ids=<id>&_limit=1&_fields=name,title,colour`, on cold and warm loads; no second read for the colour.
- [x] 3. `CnChartWidget` `resolveAggregateRefs`: the slices' referenced objects the store does not hold are read in one `_ids` request per chart (`readAggregateRefsBatched`); an id it does not return keeps its own read.
  - jest `tests/components/CnChartWidgetLabelBatch.spec.js`.
