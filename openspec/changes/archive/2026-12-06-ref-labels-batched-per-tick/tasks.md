# Tasks: ref-labels-batched-per-tick

- [x] 1. `createRefLabelResolver` in `src/composables/useRefLabels.js`: one read per store and object type per tick, the union of the ids and fields of the calls made in it.
  - jest `tests/composables/useRefLabels.spec.js`.
- [x] 2. Count the requests of a dossiq case page live after the next raise (status label + colour: 2 -> 1).
  - Live 6 Dec 2026 (app lane pipelinq overflow), NC 34.0.6 + PostgreSQL 16 (php -S), OpenRegister main 4c3b8a1b, dossiq development fdafd835 with `occ dossiq:demo:seed`, case 2026-4833 'Aanbouw Beethovenlaan 8' (/apps/dossiq/cases/5af61673-...). Both sides built from nextcloud-vue development 69de2776; before = the same tree with #2448 and #2464 reverted and CnDetailPage's first record read back on `store.fetchObject` (the #2456 hand-off off). Five warm loads per build, Playwright request log, identical on every load: 48 -> 43 API requests, repeated urls 6 -> 2. This change: the status label and colour read `statusType?_ids=...&_fields=name,title` + `&_fields=colour` (2) -> one `&_fields=name,title,colour` (1), as predicted.
- [x] 3. `CnChartWidget` `resolveAggregateRefs`: the slices' referenced objects the store does not hold are read in one `_ids` request per chart (`readAggregateRefsBatched`); an id it does not return keeps its own read.
  - jest `tests/components/CnChartWidgetLabelBatch.spec.js`.
